from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.Course import Course


async def list_active(db: AsyncSession, q: str | None = None) -> list[Course]:
    stmt = select(Course).where(Course.is_active.is_(True))
    if q:
        stmt = stmt.where(Course.name.icontains(q, autoescape=True))
    return list((await db.execute(stmt.order_by(Course.sort_order, Course.name))).scalars().all())


async def get_active_by_slug(db: AsyncSession, slug: str) -> Course | None:
    return (await db.execute(select(Course).where(Course.slug == slug, Course.is_active.is_(True)))).scalar_one_or_none()
