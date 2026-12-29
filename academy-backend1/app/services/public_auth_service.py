import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.errors import AppError
from app.dependencies.public_auth import create_public_access_token
from app.models.PublicRefreshToken import PublicRefreshToken
from app.models.PublicUser import PublicUser
from app.models.SocialIdentity import SocialIdentity
from app.repositories import public_account_repository as repo
from app.services import audit_service, email_verification_service as codes
from config import setting

# One message for wrong password, unknown email and lockout, so none of them reveals who has an account.
_BAD_LOGIN = ("Incorrect email or password. After several failed attempts, "
              f"logging in pauses for {setting.LOGIN_LOCKOUT_MINUTES} minutes.")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _audit(db, user: PublicUser, action: str, request_id: str | None) -> None:
    audit_service.record(db, actor=None, action=action, entity_type="public_user",
                         entity_id=str(user.id), request_id=request_id)


def issue_session(db: AsyncSession, user: PublicUser) -> tuple[str, str, str]:
    refresh = security.new_opaque_token()
    db.add(PublicRefreshToken(public_user_id=user.id, token_hash=security.hash_token(refresh),
                              expires_at=_now() + timedelta(days=setting.REFRESH_TOKEN_EXPIRE_DAYS)))
    user.last_login_at = _now()
    return create_public_access_token(str(user.id)), refresh, security.new_opaque_token()


async def start_signup(db: AsyncSession, full_name: str, email: str, password: str) -> dict:
    # Hash before looking the address up so both paths cost the same.
    password_hash = security.hash_password(password)
    exists = await repo.get_by_email(db, email) is not None
    return await codes.create(db, purpose="signup", email=email, decoy=exists,
                              full_name=full_name, password_hash=password_hash)


async def verify_email(db: AsyncSession, challenge_id: uuid.UUID, code: str, request_id: str | None):
    row = await codes.consume(db, challenge_id, code, {"signup", "social"})
    if await repo.get_by_email(db, row.email):
        await db.commit()
        raise AppError(409, "account_exists", "An account with this email already exists. Log in instead.")
    user = PublicUser(full_name=row.full_name, email=row.email, password_hash=row.password_hash,
                      email_verified_at=_now(), is_active=True)
    db.add(user)
    try:
        await db.flush()
        if row.provider:
            db.add(SocialIdentity(public_user_id=user.id, provider=row.provider, provider_user_id=row.provider_user_id))
            await db.flush()
    except IntegrityError:
        await db.rollback()
        raise AppError(409, "account_exists", "An account already exists. Log in instead.")
    session = issue_session(db, user)
    _audit(db, user, "public_auth.registered", request_id)
    await db.commit()
    return user, session


async def login(db: AsyncSession, email: str, password: str, request_id: str | None):
    user = await repo.get_by_email(db, email)
    if user is not None:
        await db.refresh(user, with_for_update=True)  # count concurrent failures correctly
    if user is None or user.password_hash is None:
        security.burn_password_check(password)
        raise AppError(401, "invalid_credentials", _BAD_LOGIN)
    now = _now()
    if user.locked_until and user.locked_until > now:
        security.burn_password_check(password)
        raise AppError(401, "invalid_credentials", _BAD_LOGIN)
    if not security.verify_password(user.password_hash, password):
        user.failed_login_count += 1
        if user.failed_login_count >= setting.LOGIN_MAX_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=setting.LOGIN_LOCKOUT_MINUTES)
            user.failed_login_count = 0
        _audit(db, user, "public_auth.login_failed", request_id)
        await db.commit()
        raise AppError(401, "invalid_credentials", _BAD_LOGIN)
    if not user.is_active:
        raise AppError(403, "account_deactivated", "This account has been deactivated")
    user.failed_login_count, user.locked_until = 0, None
    if security.needs_rehash(user.password_hash):
        user.password_hash = security.hash_password(password)
    session = issue_session(db, user)
    _audit(db, user, "public_auth.login", request_id)
    await db.commit()
    return user, session


async def refresh(db: AsyncSession, token: str | None):
    fail = AppError(401, "not_authenticated", "Not authenticated")
    row = await repo.lock_refresh(db, security.hash_token(token)) if token else None
    if row is None:
        raise fail
    now = _now()
    if row.revoked_at is not None:  # a used token came back: end every session of this account
        await repo.revoke_all_sessions(db, row.public_user_id, now)
        await db.commit()
        raise fail
    user = await db.get(PublicUser, row.public_user_id)
    if row.expires_at <= now or user is None or not user.is_active:
        raise fail
    row.revoked_at = now
    session = issue_session(db, user)
    await db.commit()
    return user, session


async def logout(db: AsyncSession, token: str | None) -> None:
    row = await repo.lock_refresh(db, security.hash_token(token)) if token else None
    if row and row.revoked_at is None:
        row.revoked_at = _now()
        await db.commit()


async def forgot_password(db: AsyncSession, email: str, background) -> dict:
    user = await repo.get_by_email(db, email)
    return await codes.create(db, purpose="password_reset", email=email,
                              decoy=user is None or not user.is_active, background=background)


async def reset_password(db: AsyncSession, challenge_id: uuid.UUID, code: str, password: str, request_id: str | None):
    row = await codes.consume(db, challenge_id, code, {"password_reset"})
    user = await repo.get_by_email(db, row.email)
    if user is None:
        raise AppError(400, "challenge_invalid", "This verification has ended. Please start again.")
    user.password_hash = security.hash_password(password)
    user.failed_login_count, user.locked_until = 0, None
    await repo.revoke_all_sessions(db, user.id, _now())
    _audit(db, user, "public_auth.password_reset", request_id)
    await db.commit()
