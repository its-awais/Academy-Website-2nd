
import uuid
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.Attendance import Attendance
from app.models.Enrollment import Enrollment
from app.models.Student import Student
from app.models.Course import Course


# Finds one attendance record using its UUID.
async def get_by_id(
    db: AsyncSession,
    attendance_id: uuid.UUID,
) -> Attendance | None:
    result = await db.execute(
        select(Attendance)
        .options(
            selectinload(Attendance.enrollment).selectinload(
                Enrollment.student
            ),
            selectinload(Attendance.enrollment).selectinload(
                Enrollment.course
            ),
        )
        .where(Attendance.id == attendance_id)
    )
    return result.scalar_one_or_none()
# Finds an attendance record for a specific enrollment and date.
async def get_by_enrollment_date(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
    attendance_date: date,
) -> Attendance | None:
    result = await db.execute(
        select(Attendance).where(
            Attendance.enrollment_id == enrollment_id,
            Attendance.attendance_date == attendance_date,
        )
    )
    return result.scalar_one_or_none()

# Lists attendance records with date, status, student, and course filters.
async def list_attendance(
    db: AsyncSession,
    attendance_date: date | None = None,
    status: str | None = None,
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    offset: int = 0,
    limit: int = 20,
) -> tuple[list[Attendance], int]:

    stmt = (
        select(Attendance)
        .options(
            selectinload(Attendance.enrollment).selectinload(
                Enrollment.student
            ),
            selectinload(Attendance.enrollment).selectinload(
                Enrollment.course
            ),
        )
        .join(Enrollment, Attendance.enrollment_id == Enrollment.id)
    )

    count_stmt = (
        select(func.count())
        .select_from(Attendance)
        .join(Enrollment, Attendance.enrollment_id == Enrollment.id)
    )

    if attendance_date is not None:
        stmt = stmt.where(Attendance.attendance_date == attendance_date)
        count_stmt = count_stmt.where(
            Attendance.attendance_date == attendance_date
        )

    if status is not None:
        stmt = stmt.where(Attendance.status == status)
        count_stmt = count_stmt.where(Attendance.status == status)

    if student_id is not None:
        stmt = stmt.where(Enrollment.student_id == student_id)
        count_stmt = count_stmt.where(Enrollment.student_id == student_id)

    if course_id is not None:
        stmt = stmt.where(Enrollment.course_id == course_id)
        count_stmt = count_stmt.where(Enrollment.course_id == course_id)

    total = await db.scalar(count_stmt)

    result = await db.execute(
        stmt.order_by(
            Attendance.attendance_date.desc(),
            Attendance.created_at.desc(),
        )
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total or 0
# Adds a new attendance record to the current database transaction.
async def create(
    db: AsyncSession,
    attendance: Attendance,
) -> Attendance:
    db.add(attendance)
    await db.flush()
    return attendance
# Updates an existing attendance record in the current database transaction.
async def update(
    db: AsyncSession,
    attendance: Attendance,
    update_data: dict,
) -> Attendance:
    for field, value in update_data.items():
        setattr(attendance, field, value)

    await db.flush()
    return attendance