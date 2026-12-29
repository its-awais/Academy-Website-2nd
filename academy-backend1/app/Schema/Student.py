
from datetime import date, datetime
import re
import uuid
from typing import Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    ValidationInfo,
    field_validator,
    model_validator,
)


# Normalize CNIC and roll number before field validation.
def normalize_identifier(value, info: ValidationInfo):
    if isinstance(value, str):
        value = value.strip()

        if not value:
            return None

        if info.field_name == "cnic":
            if re.fullmatch(r"[0-9]{5}-[0-9]{7}-[0-9]", value):
                return value.replace("-", "")

    return value


# Validate phone numbers as exactly 11 ASCII digits.
def validate_phone_number(value, field_name: str):
    if value is None:
        raise ValueError(f"{field_name} is required.")

    if not isinstance(value, str):
        raise ValueError(f"{field_name} must be a valid phone number.")

    value = value.strip()

    if not re.fullmatch(r"[0-9]{11}", value):
        raise ValueError(
            f"{field_name} must contain exactly 11 digits (0-9)."
        )

    return value


class StudentCreate(BaseModel):
    # Required fields
    full_name: str = Field(min_length=2, max_length=120)

    cnic: str = Field(
        pattern=r"^[0-9]{13}$",
        max_length=13,
    )

    roll_no: str = Field(
        min_length=1,
        max_length=15,
        pattern=r"^[A-Za-z0-9]+$",
    )

    guardian_name: str = Field(min_length=2, max_length=120)

    date_of_birth: date
    gender: Literal["male", "female", "other"]

    phone: str
    guardian_phone: str

    email: EmailStr
    admission_date: date

    # Optional field
    address: str | None = None

    @field_validator("cnic", "roll_no", mode="before")
    @classmethod
    def clean_identifiers(cls, value, info: ValidationInfo):
        return normalize_identifier(value, info)

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value):
        return validate_phone_number(value, "Phone number")

    @field_validator("guardian_phone", mode="before")
    @classmethod
    def validate_guardian_phone(cls, value):
        return validate_phone_number(value, "Guardian phone number")

    @field_validator("full_name", "guardian_name", mode="before")
    @classmethod
    def clean_names(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, value):
        if isinstance(value, str):
            value = value.strip()

            if not value:
                return None

        return value


class StudentUpdate(BaseModel):
    # All fields are optional here to support partial updates.
    # Explicit null values for mandatory fields are rejected below.

    full_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=120,
    )

    cnic: str | None = Field(
        default=None,
        pattern=r"^[0-9]{13}$",
        max_length=13,
    )

    roll_no: str | None = Field(
        default=None,
        min_length=1,
        max_length=15,
        pattern=r"^[A-Za-z0-9]+$",
    )

    guardian_name: str | None = Field(
        default=None,
        min_length=2,
        max_length=120,
    )

    date_of_birth: date | None = None
    gender: Literal["male", "female", "other"] | None = None

    phone: str | None = None
    guardian_phone: str | None = None

    email: EmailStr | None = None
    admission_date: date | None = None

    # Optional field
    address: str | None = None

    @field_validator("cnic", "roll_no", mode="before")
    @classmethod
    def clean_identifiers(cls, value, info: ValidationInfo):
        return normalize_identifier(value, info)

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value):
        return validate_phone_number(value, "Phone number")

    @field_validator("guardian_phone", mode="before")
    @classmethod
    def validate_guardian_phone(cls, value):
        return validate_phone_number(value, "Guardian phone number")

    @field_validator("full_name", "guardian_name", mode="before")
    @classmethod
    def clean_names(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator("email", mode="before")
    @classmethod
    def clean_email(cls, value):
        if isinstance(value, str):
            value = value.strip()

            if not value:
                return None

        return value

    @model_validator(mode="after")
    def check_required_fields(self):
        required_fields = (
            "full_name",
            "cnic",
            "roll_no",
            "guardian_name",
            "date_of_birth",
            "gender",
            "phone",
            "guardian_phone",
            "email",
            "admission_date",
        )

        for field in required_fields:
            if (
                field in self.model_fields_set
                and getattr(self, field) is None
            ):
                raise ValueError(f"{field} cannot be null or empty.")

        return self


class StudentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID

    # Required fields
    full_name: str
    cnic: str 
    roll_no: str
    guardian_name: str
    date_of_birth: date
    gender: Literal["male", "female", "other"]
    phone: str
    guardian_phone: str 
    email: EmailStr
    admission_date: date

    # Optional field
    address: str | None

    is_active: bool
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime
