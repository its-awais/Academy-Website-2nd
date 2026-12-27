
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.Course import Course
import uuid
from app.models.Enrollment import Enrollment


# Public: list active courses
async def list_active(
    db: AsyncSession, 
    q: str | None = None,
) -> list[Course]:
    stmt = select(Course).where(Course.is_active.is_(True))

    if q:
        stmt = stmt.where(Course.name.icontains(q, autoescape=True))

    result = await db.execute(
        stmt.order_by(Course.sort_order, Course.name)
    )
    return list(result.scalars().all())


# Public: get one active course by slug
async def get_active_by_slug(
    db: AsyncSession,
    slug: str,
) -> Course | None:
    result = await db.execute(
        select(Course).where(
            Course.slug == slug,
            Course.is_active.is_(True),
        )
    )
    return result.scalar_one_or_none()


# Admin: get any course by ID
async def get_by_id(
    db: AsyncSession,
    course_id,
) -> Course | None:
    result = await db.execute(
        select(Course).where(Course.id == course_id)
    )
    return result.scalar_one_or_none()


# Admin: get any course by slug
async def get_by_slug(
    db: AsyncSession,
    slug: str,
) -> Course | None:
    result = await db.execute(
        select(Course).where(Course.slug == slug)
    )
    return result.scalar_one_or_none()


# Admin: list courses with search, status filter and pagination
async def list_all(
    db: AsyncSession,
    q: str | None = None,
    is_active: bool | None = None,
    offset: int = 0,
    limit: int = 20,
) -> tuple[list[Course], int]:
    stmt = select(Course)

    if q:
        stmt = stmt.where(Course.name.icontains(q, autoescape=True))

    if is_active is not None:
        stmt = stmt.where(Course.is_active.is_(is_active))

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = await db.scalar(count_stmt)

    result = await db.execute(
        stmt.order_by(Course.sort_order, Course.name)
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total or 0
# Finds a course by its exact name to prevent duplicate course names.
async def get_by_name(db: AsyncSession, name: str) -> Course | None:
    result = await db.execute(
        select(Course).where(Course.name == name)
    )
    return result.scalar_one_or_none()
# Counts active enrollments for the courses on the current page.
async def get_active_student_counts(
    db: AsyncSession,
    course_ids: list[uuid.UUID],
) -> dict[uuid.UUID, int]:
    if not course_ids:
        return {}

    result = await db.execute(
        select(
            Enrollment.course_id,
            func.count(Enrollment.id),
        )
        .where(
            Enrollment.course_id.in_(course_ids),
            Enrollment.status == "active",
        )
        .group_by(Enrollment.course_id)
    )

    return {
        course_id: count
        for course_id, count in result.all()
    }