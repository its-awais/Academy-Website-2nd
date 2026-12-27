
import uuid
from datetime import date
from decimal import Decimal


from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload


from app.models.payment import Payment
from app.models.Enrollment import Enrollment
from app.models.Student import Student


# Loads the enrollment and its student for payment responses.
def _payment_load_options():
    return selectinload(Payment.enrollment).selectinload(Enrollment.student)


# Returns all payments belonging to an enrollment.
async def list_by_enrollment(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> list[Payment]:
    result = await db.execute(
        select(Payment)
        .options(_payment_load_options())
        .where(Payment.enrollment_id == enrollment_id)
        .order_by(Payment.payment_date.desc(), Payment.created_at.desc())
    )
    return list(result.scalars().all())


# Calculates the total amount received for an enrollment.
async def get_total_paid(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
):
    result = await db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.enrollment_id == enrollment_id
        )
    )
    return result or 0
# Calculates total payments for multiple enrollments in one query.
async def get_total_paid_by_enrollment_ids(
    db: AsyncSession,
    enrollment_ids: list[uuid.UUID],
) -> dict[uuid.UUID, Decimal]:

    if not enrollment_ids:
        return {}

    result = await db.execute(
        select(
            Payment.enrollment_id,
            func.sum(Payment.amount),
        )
        .where(Payment.enrollment_id.in_(enrollment_ids))
        .group_by(Payment.enrollment_id)
    )

    return {
        enrollment_id: amount_paid
        for enrollment_id, amount_paid in result.all()
    }

# Finds a payment using its receipt number.
async def get_by_receipt_number(
    db: AsyncSession,
    receipt_number: str,
) -> Payment | None:
    result = await db.execute(
        select(Payment)
        .options(_payment_load_options())
        .where(Payment.receipt_number == receipt_number)
    )
    return result.scalar_one_or_none()


# Adds a payment to the current database transaction.
async def create(
    db: AsyncSession,
    payment: Payment,
) -> Payment:
    db.add(payment)
    await db.flush()
    return payment


# Finds one payment using its UUID with student details loaded.
async def get_by_id(
    db: AsyncSession,
    payment_id: uuid.UUID,
) -> Payment | None:
    result = await db.execute(
        select(Payment)
        .options(_payment_load_options())
        .where(Payment.id == payment_id)
    )
    return result.scalar_one_or_none()


# Lists payments with search, filters, pagination, and total count.
async def list_payments(
    db: AsyncSession,
    *,
    q: str | None = None,
    payment_method: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    offset: int = 0,
    limit: int = 10,
):
    query = (
        select(Payment)
        .join(Enrollment, Payment.enrollment_id == Enrollment.id)
        .join(Student, Enrollment.student_id == Student.id)
        .options(_payment_load_options())
    )

    count_query = (
        select(func.count(Payment.id))
        .join(Enrollment, Payment.enrollment_id == Enrollment.id)
        .join(Student, Enrollment.student_id == Student.id)
    )

    conditions = []

    if q:
        search = f"%{q.strip()}%"
        conditions.append(
            or_(
                Payment.receipt_number.ilike(search),
                Student.full_name.ilike(search),
            )
        )

    if payment_method:
        conditions.append(
            Payment.payment_method == payment_method
        )

    if date_from:
        conditions.append(Payment.payment_date >= date_from)

    if date_to:
        conditions.append(Payment.payment_date <= date_to)

    if conditions:
        query = query.where(*conditions)
        count_query = count_query.where(*conditions)

    total = await db.scalar(count_query)

    result = await db.execute(
        query
        .order_by(
            Payment.payment_date.desc(),
            Payment.created_at.desc(),
        )
        .offset(offset)
        .limit(limit)
    )

    return list(result.scalars().all()), total or 0


# Retrieves and locks a payment row to prevent concurrent modifications.
async def get_by_id_for_update(
    db: AsyncSession,
    payment_id: uuid.UUID,
) -> Payment | None:
    result = await db.execute(
        select(Payment)
        .options(_payment_load_options())
        .where(Payment.id == payment_id)
        .with_for_update()
    )
    return result.scalar_one_or_none()


# Deletes a payment from the current database transaction.
async def delete(
    db: AsyncSession,
    payment: Payment,
) -> None:
    await db.delete(payment)
    await db.flush()
