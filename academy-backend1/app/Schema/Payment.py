import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


PaymentMethod = Literal["cash", "bank_transfer", "online_payment"]


# Validates the information required to record a payment.
class PaymentCreate(BaseModel):
    enrollment_id: uuid.UUID

    amount: Decimal = Field(
        gt=0,
        max_digits=12,
        decimal_places=2,
    )

    payment_method: PaymentMethod

    reference_number: str | None = Field(
        default=None,
        max_length=100,
    )

    payment_date: date | None = None


# Validates fields that an Admin can change on an existing payment.
class PaymentUpdate(BaseModel):
    amount: Decimal | None = Field(
        default=None,
        gt=0,
        max_digits=12,
        decimal_places=2,
    )

    payment_method: PaymentMethod | None = None

    reference_number: str | None = Field(
        default=None,
        max_length=100,
    )

    payment_date: date | None = None

    # Ensures at least one valid field is supplied in a payment update.
    @model_validator(mode="after")
    def validate_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")

        for field in ("amount", "payment_method", "payment_date"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")

        return self


# Returns one recorded payment and its receipt details.
class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    receipt_number: str
    enrollment_id: uuid.UUID
    student_name: str
    amount: Decimal
    payment_method: PaymentMethod
    reference_number: str | None
    payment_date: date
    recorded_by_id: uuid.UUID
    created_at: datetime


# Returns the current financial summary of an enrollment.
class EnrollmentPaymentSummary(BaseModel):
    enrollment_id: uuid.UUID
    total_fee: Decimal
    amount_paid: Decimal
    balance: Decimal
    payment_status: Literal["unpaid", "partially_paid", "paid"]