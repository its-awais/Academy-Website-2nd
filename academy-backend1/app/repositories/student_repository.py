
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.Student import Student


async def get_by_id(
    db: AsyncSession,
    student_id: uuid.UUID,
) -> Student | None:
    result = await db.execute(
        select(Student).where(Student.id == student_id)
    )
    return result.scalar_one_or_none()


# Finds a student by CNIC, optionally excluding one student during updates.
async def get_by_cnic(
    db: AsyncSession,
    cnic: str,
    exclude_id: uuid.UUID | None = None,
) -> Student | None:
    stmt = select(Student).where(Student.cnic == cnic)

    if exclude_id is not None:
        stmt = stmt.where(Student.id != exclude_id)

    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def list_students(
    db: AsyncSession,
    q: str | None = None,
    is_active: bool | None = None,
    offset: int = 0,
    limit: int = 20,
) -> tuple[list[Student], int]:

    stmt = select(Student)
    count_stmt = select(func.count()).select_from(Student)

    if q:
        search = or_(
            Student.full_name.icontains(q, autoescape=True),
            Student.guardian_name.icontains(q, autoescape=True),
            Student.phone.icontains(q, autoescape=True),
        )
        stmt = stmt.where(search)
        count_stmt = count_stmt.where(search)

    if is_active is not None:
        stmt = stmt.where(Student.is_active == is_active)
        count_stmt = count_stmt.where(Student.is_active == is_active)

    total = await db.scalar(count_stmt)

    result = await db.execute(
        stmt.order_by(Student.created_at.desc())
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total or 0