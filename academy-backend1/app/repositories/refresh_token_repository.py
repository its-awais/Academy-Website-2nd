import uuid
from datetime import datetime
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.RefreshToken import RefreshToken


async def add(db: AsyncSession, *, user_id: uuid.UUID, token_hash: str, expires_at: datetime) -> RefreshToken:
    row = RefreshToken(user_id=user_id, token_hash=token_hash, expires_at=expires_at)
    db.add(row)
    return row


async def get_by_hash(db: AsyncSession, token_hash: str) -> RefreshToken | None:
    return (await db.execute(select(RefreshToken).where(RefreshToken.token_hash == token_hash))).scalar_one_or_none()


async def revoke_all_for_user(db: AsyncSession, user_id: uuid.UUID, now: datetime) -> None:
    await db.execute(update(RefreshToken)
                     .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
                     .values(revoked_at=now))
