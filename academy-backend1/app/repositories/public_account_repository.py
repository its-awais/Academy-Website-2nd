import uuid
from datetime import datetime

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.EmailVerification import EmailVerification
from app.models.PublicRefreshToken import PublicRefreshToken
from app.models.PublicUser import PublicUser
from app.models.SocialIdentity import SocialIdentity


async def get_by_email(db: AsyncSession, email: str) -> PublicUser | None:
    return (await db.execute(select(PublicUser).where(PublicUser.email == email.lower()))).scalar_one_or_none()


async def get_identity(db: AsyncSession, provider: str, provider_user_id: str) -> SocialIdentity | None:
    stmt = select(SocialIdentity).where(SocialIdentity.provider == provider,
                                        SocialIdentity.provider_user_id == provider_user_id)
    return (await db.execute(stmt)).scalar_one_or_none()


async def providers_for(db: AsyncSession, user_id: uuid.UUID) -> list[str]:
    stmt = select(SocialIdentity.provider).where(SocialIdentity.public_user_id == user_id)
    return sorted((await db.execute(stmt)).scalars().all())


async def lock_email(db: AsyncSession, email: str) -> None:
    """Serialises code sending per address until the transaction ends."""
    await db.execute(select(func.pg_advisory_xact_lock(func.hashtext(email))))


async def sends_since(db: AsyncSession, email: str, since: datetime) -> tuple[int, datetime | None]:
    stmt = select(func.coalesce(func.sum(EmailVerification.send_count), 0), func.max(EmailVerification.last_sent_at)).where(
        EmailVerification.email == email, EmailVerification.last_sent_at >= since)
    total, last = (await db.execute(stmt)).one()
    return total, last


async def purge_challenges(db: AsyncSession, before: datetime) -> None:
    await db.execute(delete(EmailVerification).where(EmailVerification.last_sent_at < before))


async def lock_challenge(db: AsyncSession, challenge_id: uuid.UUID) -> EmailVerification | None:
    return await db.get(EmailVerification, challenge_id, with_for_update=True, populate_existing=True)


async def lock_refresh(db: AsyncSession, token_hash: str) -> PublicRefreshToken | None:
    stmt = select(PublicRefreshToken).where(PublicRefreshToken.token_hash == token_hash).with_for_update()
    return (await db.execute(stmt)).scalar_one_or_none()


async def revoke_all_sessions(db: AsyncSession, user_id: uuid.UUID, now: datetime) -> None:
    await db.execute(update(PublicRefreshToken).where(
        PublicRefreshToken.public_user_id == user_id, PublicRefreshToken.revoked_at.is_(None)).values(revoked_at=now))
