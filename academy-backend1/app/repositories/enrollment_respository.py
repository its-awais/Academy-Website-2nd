
import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.Enrollment import Enrollment
from app.models.Student import Student
from app.models.Course import Course



# Finds one enrollment using its UUID.
# Finds one enrollment using its UUID and loads its related records.
# Finds one enrollment using its UUID and loads its related records.
async def get_by_id(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> Enrollment | None:
    result = await db.execute(
        select(Enrollment)
        .options(
            selectinload(Enrollment.student),
            selectinload(Enrollment.course),
        )
        .where(Enrollment.id == enrollment_id)
    )
    return result.scalar_one_or_none()


# Finds an existing non-cancelled enrollment for a student and course.
async def get_by_student_course(
    db: AsyncSession,
    student_id: uuid.UUID,
    course_id: uuid.UUID,
) -> Enrollment | None:
    result = await db.execute(
        select(Enrollment).where(
            Enrollment.student_id == student_id,
            Enrollment.course_id == course_id,
            Enrollment.status != "cancelled",
        )
    )
    return result.scalar_one_or_none()


# Lists enrollments with search, status filters, and pagination.
async def list_enrollments(
    db: AsyncSession,
    q: str | None = None,
    status: str | None = None,
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    offset: int = 0,
    limit: int = 20,
) -> tuple[list[Enrollment], int]:

    stmt = (
        select(Enrollment)
        .options(
            selectinload(Enrollment.student),
            selectinload(Enrollment.course),
        )
        .join(Student, Enrollment.student_id == Student.id)
        .join(Course, Enrollment.course_id == Course.id)
    )

    count_stmt = (
        select(func.count())
        .select_from(Enrollment)
        .join(Student, Enrollment.student_id == Student.id)
        .join(Course, Enrollment.course_id == Course.id)
    )

    if q:
        search = or_(
            Student.full_name.icontains(q, autoescape=True),
            Student.phone.icontains(q, autoescape=True),
            Course.name.icontains(q, autoescape=True),
        )
        stmt = stmt.where(search)
        count_stmt = count_stmt.where(search)

    if status is not None:
        stmt = stmt.where(Enrollment.status == status)
        count_stmt = count_stmt.where(Enrollment.status == status)

    if student_id is not None:
        stmt = stmt.where(Enrollment.student_id == student_id)
        count_stmt = count_stmt.where(Enrollment.student_id == student_id)

    if course_id is not None:
        stmt = stmt.where(Enrollment.course_id == course_id)
        count_stmt = count_stmt.where(Enrollment.course_id == course_id)

    total = await db.scalar(count_stmt)

    result = await db.execute(
        stmt.order_by(Enrollment.created_at.desc())
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total or 0


# Adds a new enrollment to the current database transaction.
async def create(
    db: AsyncSession,
    enrollment: Enrollment,
) -> Enrollment:
    db.add(enrollment)
    await db.flush()
    return enrollment

# Locks an enrollment row while its payment balance is being checked.
async def get_by_id_for_update(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> Enrollment | None:
    result = await db.execute(
        select(Enrollment)
        .where(Enrollment.id == enrollment_id)
        .with_for_update()
    )
    return result.scalar_one_or_none()
