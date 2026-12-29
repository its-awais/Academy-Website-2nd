
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core import security
from app.core.errors import AppError
from app.models.User import User
from app.repositories import (
    refresh_token_repository as tokens,
    user_repository as users,
)
from app.services import audit_service
from config import setting
from app.models import Role


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def _issue_tokens(
    db: AsyncSession,
    user: User,
) -> tuple[str, str, str]:
    refresh = security.new_opaque_token()

    await tokens.add(
        db,
        user_id=user.id,
        token_hash=security.hash_token(refresh),
        expires_at=_now()
        + timedelta(days=setting.REFRESH_TOKEN_EXPIRE_DAYS),
    )

    access = security.create_access_token(
        str(user.id),
        user.role.value,
    )

    return access, refresh, security.new_opaque_token()


async def login(
    db: AsyncSession,
    email: str,
    password: str,
    request_id: str | None,
    portal: str,
):
    user = await users.get_by_email(db, email)

    if user is None:
        security.burn_password_check(password)
        raise AppError(
            401,
            "invalid_credentials",
            "Incorrect email or password",
        )

    now = _now()

    if user.locked_until and user.locked_until > now:
        raise AppError(
            429,
            "account_locked",
            "Too many failed attempts. Try again later.",
        )

    if not security.verify_password(user.password_hash, password):
        user.failed_login_count += 1

        if user.failed_login_count >= setting.LOGIN_MAX_ATTEMPTS:
            user.locked_until = now + timedelta(
                minutes=setting.LOGIN_LOCKOUT_MINUTES
            )
            user.failed_login_count = 0

        audit_service.record(
            db,
            actor=user,
            action="auth.login_failed",
            entity_type="user",
            entity_id=str(user.id),
            request_id=request_id,
        )

        await db.commit()

        raise AppError(
            401,
            "invalid_credentials",
            "Incorrect email or password",
        )

    if not user.is_active:
        raise AppError(
            403,
            "account_deactivated",
            "This account has been deactivated",
        )

    # Both Admin and Subadmin accounts use the same staff login portal.
    if portal != "staff":
        raise AppError(
            400,
            "invalid_portal",
            "Invalid login portal",
        )

    user.failed_login_count = 0
    user.locked_until = None
    user.last_login_at = now

    if security.needs_rehash(user.password_hash):
        user.password_hash = security.hash_password(password)

    access, refresh, csrf = await _issue_tokens(db, user)

    audit_service.record(
        db,
        actor=user,
        action="auth.login",
        entity_type="user",
        entity_id=str(user.id),
        request_id=request_id,
    )

    await db.commit()

    return user, access, refresh, csrf


async def refresh(
    db: AsyncSession,
    refresh_token: str | None,
    request_id: str | None,
):
    if not refresh_token:
        raise AppError(
            401,
            "not_authenticated",
            "Not authenticated",
        )

    row = await tokens.get_by_hash(
        db,
        security.hash_token(refresh_token),
    )

    if row is None:
        raise AppError(
            401,
            "not_authenticated",
            "Not authenticated",
        )

    now = _now()

    if row.revoked_at is not None:
        # A used/revoked token came back: assume theft,
        # end every session of that user.
        await tokens.revoke_all_for_user(db, row.user_id, now)
        await db.commit()

        raise AppError(
            401,
            "not_authenticated",
            "Not authenticated",
        )

    user = await users.get_by_id(db, row.user_id)

    if row.expires_at <= now or user is None or not user.is_active:
        raise AppError(
            401,
            "not_authenticated",
            "Not authenticated",
        )

    row.revoked_at = now  # Rotate refresh token.

    access, new_refresh, csrf = await _issue_tokens(db, user)

    await db.commit()

    return user, access, new_refresh, csrf


async def logout(
    db: AsyncSession,
    refresh_token: str | None,
) -> None:
    if not refresh_token:
        return

    row = await tokens.get_by_hash(
        db,
        security.hash_token(refresh_token),
    )

    if row and row.revoked_at is None:
        row.revoked_at = _now()
        await db.commit()


async def change_password(
    db: AsyncSession,
    user: User,
    current: str,
    new: str,
    request_id: str | None,
):
    if not security.verify_password(user.password_hash, current):
        raise AppError(
            400,
            "wrong_password",
            "Current password is incorrect",
        )

    if current == new:
        raise AppError(
            400,
            "same_password",
            "Choose a different password",
        )

    user.password_hash = security.hash_password(new)
    user.must_change_password = False

    # Sign out other sessions.
    await tokens.revoke_all_for_user(db, user.id, _now())

    access, refresh_token, csrf = await _issue_tokens(db, user)

    audit_service.record(
        db,
        actor=user,
        action="auth.password_changed",
        entity_type="user",
        entity_id=str(user.id),
        request_id=request_id,
    )

    await db.commit()

    return access, refresh_token, csrf
