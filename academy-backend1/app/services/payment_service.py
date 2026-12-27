
import uuid
from datetime import date
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError
from app.models.Enrollment import Enrollment
from app.models.payment import Payment
from app.models.User import User
from app.repositories import payment_repository as repo
from app.repositories import enrollment_respository as enrollment_repo
from app.Schema.Payment import PaymentCreate, PaymentUpdate
from app.services import audit_service



# Creates a safe snapshot of payment information for audit logs.
def _snapshot(payment: Payment) -> dict:
    return {
        "receipt_number": payment.receipt_number,
        "enrollment_id": str(payment.enrollment_id),
        "amount": str(payment.amount),
        "payment_method": payment.payment_method,
        "reference_number": payment.reference_number,
        "payment_date": payment.payment_date.isoformat(),
        "recorded_by_id": str(payment.recorded_by_id),
    }


# Calculates the payment status from the amount received and total fee.
def _payment_status(total_fee: Decimal, amount_paid: Decimal) -> str:
    if amount_paid == 0:
        return "unpaid"

    if amount_paid < total_fee:
        return "partially_paid"

    return "paid"


# Finds an enrollment or raises a 404 error.
async def _get_enrollment(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
    *,
    lock: bool = False,
) -> Enrollment:
    if lock:
        enrollment = await enrollment_repo.get_by_id_for_update(
            db, enrollment_id
        )
    else:
        enrollment = await enrollment_repo.get_by_id(db, enrollment_id)

    if enrollment is None:
        raise AppError(404, "not_found", "Enrollment not found")

    return enrollment


# Records a payment after locking the enrollment and checking its balance.
async def create_payment(
    db: AsyncSession,
    actor: User,
    data: PaymentCreate,
    request_id: str | None,
) -> Payment:
    try:
        enrollment = await _get_enrollment(
            db, data.enrollment_id, lock=True
        )

        if enrollment.status == "cancelled":
            raise AppError(
                400,
                "cancelled_enrollment",
                "Cannot record a payment for a cancelled enrollment",
            )

        amount_paid = Decimal(
            str(await repo.get_total_paid(db, enrollment.id))
        )

        balance = enrollment.total_fee - amount_paid

        if balance <= 0:
            raise AppError(
                400,
                "already_paid",
                "This enrollment has no remaining balance",
            )

        if data.amount > balance:
            raise AppError(
                400,
                "payment_exceeds_balance",
                f"Payment exceeds the remaining balance of {balance}",
            )

        payment = Payment(
            receipt_number=(
                f"PAY-{date.today():%Y%m%d}-{uuid.uuid4().hex[:10].upper()}"
            ),
            enrollment_id=enrollment.id,
            amount=data.amount,
            payment_method=data.payment_method,
            reference_number=data.reference_number,
            payment_date=data.payment_date or date.today(),
            recorded_by_id=actor.id,
        )

        await repo.create(db, payment)

        audit_service.record(
            db,
            actor=actor,
            action="payment.created",
            entity_type="payment",
            entity_id=str(payment.id),
            new=_snapshot(payment),
            request_id=request_id,
        )

        await db.commit()
        # Reloads the payment with its enrollment and student relationships.
        payment = await repo.get_by_id(db, payment.id)

        return payment

    except AppError:
        await db.rollback()
        raise

    except IntegrityError:
        await db.rollback()
        raise AppError(
            409,
            "payment_conflict",
            "Could not record this payment because of a database conflict",
        )

    except Exception:
        await db.rollback()
        raise


# Retrieves a payment or raises a 404 error.
async def get_payment(
    db: AsyncSession,
    payment_id: uuid.UUID,
) -> Payment:
    payment = await repo.get_by_id(db, payment_id)

    if payment is None:
        raise AppError(404, "not_found", "Payment not found")

    return payment


# Returns all payment records for one enrollment.
async def get_payment_history(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> list[Payment]:
    await _get_enrollment(db, enrollment_id)
    return await repo.list_by_enrollment(db, enrollment_id)


# Calculates the current amount paid, balance, and payment status.
async def get_payment_summary(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> dict:
    enrollment = await _get_enrollment(db, enrollment_id)

    amount_paid = Decimal(
        str(await repo.get_total_paid(db, enrollment.id))
    )

    balance = enrollment.total_fee - amount_paid

    return {
        "enrollment_id": enrollment.id,
        "total_fee": enrollment.total_fee,
        "amount_paid": amount_paid,
        "balance": balance,
        "payment_status": _payment_status(
            enrollment.total_fee,
            amount_paid,
        ),
    }
# Updates an existing payment and records the changes in the audit log.
async def update_payment(
    db: AsyncSession,
    actor: User,
    payment_id: uuid.UUID,
    data: PaymentUpdate,
    request_id: str | None = None,
) -> Payment:
    try:
        # Find the payment before locking its enrollment.
        payment = await repo.get_by_id(db, payment_id)

        if not payment:
            raise AppError(
                status_code=404,
                code="payment_not_found",
                detail="Payment not found.",
            )

        # Lock the enrollment to prevent concurrent payment changes.
        enrollment = await _get_enrollment(
            db,
            payment.enrollment_id,
            lock=True,
        )

        # Lock the payment before modifying it.
        payment = await repo.get_by_id_for_update(db, payment_id)

        if not payment:
            raise AppError(
                status_code=404,
                code="payment_not_found",
                detail="Payment not found.",
            )

        if enrollment.status == "cancelled":
            raise AppError(
                400,
                "enrollment_cancelled",
                "Payments for cancelled enrollments cannot be updated.",
            )

        old_snapshot = _snapshot(payment)

        # Calculate the maximum amount this payment can have.
        if "amount" in data.model_fields_set:
            total_paid = Decimal(
                str(await repo.get_total_paid(db, enrollment.id))
            )

            other_payments = total_paid - payment.amount
            available_amount = enrollment.total_fee - other_payments

            if data.amount > available_amount:
                raise AppError(
                    400,
                    "payment_exceeds_balance",
                    "Updated payment amount exceeds the remaining balance.",
                )

        # Apply only the fields supplied by the Admin.
        for field in data.model_fields_set:
            setattr(payment, field, getattr(data, field))

        await db.flush()

        # Preserve both the original and updated payment details.
        audit_service.record(
            db,
            actor=actor,
            action="payment.updated",
            entity_type="payment",
            entity_id=str(payment.id),
            old=old_snapshot,
            new=_snapshot(payment),
            request_id=request_id,
        )

        await db.commit()
        await db.refresh(payment)

        return payment

    except AppError:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise
    except IntegrityError:
        await db.rollback()
        raise AppError(
            409,
            "payment_conflict",
            "Could not update this payment because of a database conflict",
        )


# Permanently deletes a payment while preserving its audit history.
async def delete_payment(
    db: AsyncSession,
    actor: User,
    payment_id: uuid.UUID,
    request_id: str | None = None,
) -> None:
    try:
        # Find the payment to identify its enrollment.
        payment = await repo.get_by_id(db, payment_id)

        if not payment:
            raise AppError(
                status_code=404,
                code="payment_not_found",
                detail="Payment not found.",
            )

        # Lock the enrollment before deleting its payment.
        await _get_enrollment(
            db,
            payment.enrollment_id,
            lock=True,
        )

        # Lock the payment before deletion.
        payment = await repo.get_by_id_for_update(db, payment_id)

        if not payment:
            raise AppError(
                status_code=404,
                code="payment_not_found",
                detail="Payment not found.",
            )

        old_snapshot = _snapshot(payment)

        # Delete only the payment record.
        await repo.delete(db, payment)

        # Keep a permanent record of the deleted payment.
        audit_service.record(
            db,
            actor=actor,
            action="payment.deleted",
            entity_type="payment",
            entity_id=str(payment_id),
            old=old_snapshot,
            request_id=request_id,
        )

        await db.commit()

    except AppError:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise
