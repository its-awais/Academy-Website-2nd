import uuid
from datetime import datetime, timezone
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from app.core import security
from app.core.errors import AppError
from app.models.User import Role, User
from app.repositories import refresh_token_repository as tokens, user_repository as repo
from app.services import audit_service


def _snapshot(u: User) -> dict:
    return {"full_name": u.full_name, "email": u.email, "role": u.role.value, "is_active": u.is_active}


async def _get(db: AsyncSession, user_id: uuid.UUID) -> User:
    user = await repo.get_by_id(db, user_id)
    if user is None:
        raise AppError(404, "not_found", "User not found")
    return user


async def create_subadmin(db: AsyncSession, actor: User, *, full_name: str, email: str,
                          temporary_password: str, request_id: str | None) -> User:
    if await repo.get_by_email(db, email):
        raise AppError(409, "email_taken", "An account with this email already exists")
    user = User(full_name=full_name.strip(), email=email.lower(), role=Role.subadmin,
                password_hash=security.hash_password(temporary_password),
                must_change_password=True, created_by_id=actor.id)
    db.add(user)
    try:
        await db.flush()
    except IntegrityError:
        await db.rollback()
        raise AppError(409, "email_taken", "An account with this email already exists")
    audit_service.record(db, actor=actor, action="user.created", entity_type="user",
                         entity_id=str(user.id), new=_snapshot(user), request_id=request_id)
    await db.commit()
    return user


async def update_user(db: AsyncSession, actor: User, user_id: uuid.UUID, *, full_name: str, request_id: str | None) -> User:
    user = await _get(db, user_id)
    old = _snapshot(user)
    user.full_name = full_name.strip()
    audit_service.record(db, actor=actor, action="user.updated", entity_type="user",
                         entity_id=str(user.id), old=old, new=_snapshot(user), request_id=request_id)
    await db.commit()
    return user


async def set_active(db: AsyncSession, actor: User, user_id: uuid.UUID, *, active: bool, request_id: str | None) -> User:
    user = await _get(db, user_id)
    if user.role == Role.admin or user.id == actor.id:
        raise AppError(400, "not_allowed", "The Admin account cannot be deactivated")
    if user.is_active == active:
        return user
    old = _snapshot(user)
    user.is_active = active
    if not active:
        await tokens.revoke_all_for_user(db, user.id, datetime.now(timezone.utc))  # end sessions now
    audit_service.record(db, actor=actor, action="user.reactivated" if active else "user.deactivated",
                         entity_type="user", entity_id=str(user.id), old=old, new=_snapshot(user), request_id=request_id)
    await db.commit()
    return user


async def reset_password(db: AsyncSession, actor: User, user_id: uuid.UUID, *, temporary_password: str, request_id: str | None) -> User:
    user = await _get(db, user_id)
    if user.role == Role.admin:
        raise AppError(400, "not_allowed", "Use change-password for the Admin account")
    user.password_hash = security.hash_password(temporary_password)
    user.must_change_password = True
    user.failed_login_count, user.locked_until = 0, None
    await tokens.revoke_all_for_user(db, user.id, datetime.now(timezone.utc))
    audit_service.record(db, actor=actor, action="user.password_reset", entity_type="user",
                         entity_id=str(user.id), request_id=request_id)
    await db.commit()
    return user
