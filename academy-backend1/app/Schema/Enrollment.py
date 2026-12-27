import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import AliasPath, BaseModel, ConfigDict, Field


class EnrollmentCreate(BaseModel):
    student_id: uuid.UUID
    course_id: uuid.UUID

    discount_amount: Decimal = Field(
        default=Decimal("0.00"),
        ge=0,
        max_digits=12,
        decimal_places=2,
    )



class EnrollmentStatusUpdate(BaseModel):
    status: str = Field(pattern="^(active|completed|cancelled)$")


class EnrollmentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    student_id: uuid.UUID
    course_id: uuid.UUID
    student_name: str = Field(
    validation_alias=AliasPath("student", "full_name")
)
    course_name: str = Field(
    validation_alias=AliasPath("course", "name")
)
    enrollment_date: date
    course_fee: Decimal
    admission_fee: Decimal
    discount_amount: Decimal
    total_fee: Decimal
    status: str
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime