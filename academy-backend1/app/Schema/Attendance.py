
import uuid
from datetime import date, datetime
from typing import Literal

from pydantic import (
    AliasPath,
    BaseModel,
    ConfigDict,
    Field,
    model_validator,
)


AttendanceStatus = Literal["present", "absent", "leave"]


# Validates the information required to mark attendance.
class AttendanceCreate(BaseModel):
    enrollment_id: uuid.UUID
    attendance_date: date
    status: AttendanceStatus
    remarks: str | None = Field(default=None, max_length=500)


# Validates fields that can be changed on an existing attendance record.
class AttendanceUpdate(BaseModel):
    status: AttendanceStatus | None = None
    remarks: str | None = Field(default=None, max_length=500)

    # Ensures at least one field is supplied and status is not null.
    @model_validator(mode="after")
    def validate_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided")

        if "status" in self.model_fields_set and self.status is None:
            raise ValueError("status cannot be null")

        return self


# Returns an attendance record with student and course details.
class AttendanceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    enrollment_id: uuid.UUID
    attendance_date: date
    status: AttendanceStatus
    marked_by_id: uuid.UUID
    remarks: str | None
    created_at: datetime
    updated_at: datetime

    student_name: str = Field(
        validation_alias=AliasPath("enrollment", "student", "full_name")
    )

    course_name: str = Field(
        validation_alias=AliasPath("enrollment", "course", "name")
    )
