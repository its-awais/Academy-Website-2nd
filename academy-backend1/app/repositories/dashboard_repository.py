
from datetime import date
from decimal import Decimal

from sqlalchemy import case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.Student import Student
from app.models.Course import Course
from app.models.Enrollment import Enrollment
from app.models.payment import Payment
from app.models.Attendance import Attendance
from datetime import date

# Returns the total number of active students.
async def count_active_students(db: AsyncSession) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(Student)
        .where(Student.is_active.is_(True))
    )
    return result.scalar_one()


# Returns the total number of active courses.
async def count_active_courses(db: AsyncSession) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(Course)
        .where(Course.is_active.is_(True))
    )
    return result.scalar_one()


# Returns the total number of active enrollments.
async def count_active_enrollments(db: AsyncSession) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(Enrollment)
        .where(Enrollment.status == "active")
    )
    return result.scalar_one()


# Returns the total amount of payments recorded.
async def get_total_payments_collected(db: AsyncSession) -> Decimal:
    result = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0))
    )
    return result.scalar_one()


# Returns the outstanding balance for all non-cancelled enrollments.
async def get_outstanding_balance(db: AsyncSession) -> Decimal:
    payment_totals = (
        select(
            Payment.enrollment_id,
            func.sum(Payment.amount).label("total_paid"),
        )
        .group_by(Payment.enrollment_id)
        .subquery()
    )

    remaining_balance = (
        Enrollment.total_fee
        - func.coalesce(payment_totals.c.total_paid, 0)
    )

    result = await db.execute(
        select(
            func.coalesce(
                func.sum(
                    case(
                        (remaining_balance > 0, remaining_balance),
                        else_=0,
                    )
                ),
                0,
            )
        )
        .select_from(Enrollment)
        .outerjoin(
            payment_totals,
            Enrollment.id == payment_totals.c.enrollment_id,
        )
        .where(Enrollment.status != "cancelled")
    )

    return result.scalar_one()


# Returns today's attendance totals grouped by attendance status.
async def get_today_attendance_summary(
    db: AsyncSession,
    attendance_date: date,
) -> dict[str, int]:
    result = await db.execute(
        select(
            Attendance.status,
            func.count().label("total"),
        )
        .where(Attendance.attendance_date == attendance_date)
        .group_by(Attendance.status)
    )

    summary = {
        "present": 0,
        "absent": 0,
        "leave": 0,
    }

    for status, total in result.all():
        summary[status] = total

    return summary

# Returns payment totals grouped by month for the last six months.
async def get_monthly_payments(
    db: AsyncSession,
    current_date: date,
) -> list[dict]:
    from sqlalchemy import extract

    months = []

    # Builds the six calendar months, including months without payments.
    for offset in range(5, -1, -1):
        month_index = current_date.month - offset
        year = current_date.year

        while month_index <= 0:
            month_index += 12
            year -= 1

        months.append(date(year, month_index, 1))

    result = await db.execute(
        select(
            extract("year", Payment.payment_date).label("year"),
            extract("month", Payment.payment_date).label("month"),
            func.sum(Payment.amount).label("total"),
        )
        .where(
            Payment.payment_date >= months[0],
            Payment.payment_date < (
                date(
                    current_date.year + 1, 1, 1
                )
                if current_date.month == 12
                else date(current_date.year, current_date.month + 1, 1)
            ),
        )
        .group_by(
            extract("year", Payment.payment_date),
            extract("month", Payment.payment_date),
        )
    )

    totals = {
        (int(year), int(month)): total
        for year, month, total in result.all()
    }

    return [
        {
            "month": month.strftime("%b"),
            "amount": totals.get((month.year, month.month), Decimal("0.00")),
        }
        for month in months
    ]
