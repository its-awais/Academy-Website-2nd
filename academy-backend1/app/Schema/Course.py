
from decimal import Decimal
import uuid
from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


class AdminCourseCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    slug: str = Field(min_length=2, max_length=140)
    duration_months: int | None = Field(default=None, ge=1, le=120)
    duration_label: str = Field(min_length=2, max_length=60)
    description: str = ""
    standard_fee: Decimal | None = Field(default=None, ge=0)
    admission_fee: Decimal = Field(default=Decimal("0.00"), ge=0)
    is_active: bool = True
    sort_order: int = 0


class AdminCourseUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    slug: str | None = Field(default=None, min_length=2, max_length=140)
    duration_months: int | None = Field(default=None, ge=1, le=120)
    duration_label: str | None = Field(default=None, min_length=2, max_length=60)
    description: str | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class CourseRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    name: str
    slug: str
    duration_months: int | None
    duration_label: str
    description: str
    standard_fee: Decimal | None
    admission_fee: Decimal
    is_active: bool
    sort_order: int
class CourseListRead(CourseRead):
    active_student_count: int
class CourseFeesUpdate(BaseModel):
    standard_fee: Decimal | None = Field(default=None, ge=0)
    admission_fee: Decimal = Field(default=Decimal("0.00"), ge=0)
# Returns one student's enrollment and payment details
# for the course roster.
class CourseStudentRead(BaseModel):
    student_id: uuid.UUID
    student_name: str
    roll_no: str | None
    phone: str

    enrollment_id: uuid.UUID
    enrollment_date: date
    status: Literal["active", "completed", "cancelled"]

    total_fee: Decimal
    amount_paid: Decimal
    balance: Decimal
    payment_status: Literal[
        "unpaid",
        "partially_paid",
        "paid",
    ]