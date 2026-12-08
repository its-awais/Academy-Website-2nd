import uuid
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.User import Role, User


async def get_by_id(db: AsyncSession, user_id: uuid.UUID | str) -> User | None:
    return await db.get(User, user_id)


async def get_by_email(db: AsyncSession, email: str) -> User | None:
    return (await db.execute(select(User).where(User.email == email.lower()))).scalar_one_or_none()


async def list_users(db: AsyncSession, *, q: str | None, role: Role | None,
                     is_active: bool | None, offset: int, limit: int) -> tuple[list[User], int]:
    stmt = select(User)
    if q:
        stmt = stmt.where(or_(User.full_name.icontains(q, autoescape=True), User.email.icontains(q, autoescape=True)))
    if role:
        stmt = stmt.where(User.role == role)
    if is_active is not None:
        stmt = stmt.where(User.is_active == is_active)
    total = (await db.execute(select(func.count()).select_from(stmt.subquery()))).scalar_one()
    rows = (await db.execute(stmt.order_by(User.created_at.desc(), User.id).offset(offset).limit(limit))).scalars().all()
    return list(rows), total
