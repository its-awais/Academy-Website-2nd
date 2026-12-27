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


class StudentCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)

    cnic: str = Field(pattern=r"^[0-9]{13}$", max_length=13)

    roll_no: str | None = Field(
        default=None,
        min_length=1,
        max_length=15,
        pattern=r"^[A-Za-z0-9]+$",
    )

    guardian_name: str = Field(min_length=2, max_length=120)
    date_of_birth: date | None = None
    gender: Literal["male", "female", "other"] | None = None
    phone: str = Field(min_length=7, max_length=30)
    guardian_phone: str | None = Field(default=None, max_length=30)
    email: EmailStr | None = None
    address: str | None = None
    admission_date: date | None = None

    # Normalize identifiers before checking their formats.
    @field_validator("cnic", "roll_no", mode="before")
    @classmethod
    def clean_identifiers(cls, value, info: ValidationInfo):
        return normalize_identifier(value, info)

    # Remove surrounding whitespace from names.
    @field_validator("full_name", "guardian_name")
    @classmethod
    def clean_names(cls, value: str) -> str:
        return value.strip()

    # Convert an empty email into null.
    @field_validator("email", mode="before")
    @classmethod
    def empty_email(cls, value):
        return None if value == "" else value


class StudentUpdate(BaseModel):
    full_name: str | None = Field(
        default=None, min_length=2, max_length=120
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
        default=None, min_length=2, max_length=120
    )
    date_of_birth: date | None = None
    gender: Literal["male", "female", "other"] | None = None
    phone: str | None = Field(
        default=None, min_length=7, max_length=30
    )
    guardian_phone: str | None = Field(default=None, max_length=30)
    email: EmailStr | None = None
    address: str | None = None
    admission_date: date | None = None

    # Normalize identifiers and prevent explicitly clearing CNIC.
    @field_validator("cnic", "roll_no", mode="before")
    @classmethod
    def clean_identifiers(cls, value, info: ValidationInfo):
        value = normalize_identifier(value, info)

        if info.field_name == "cnic" and value is None:
            raise ValueError("CNIC cannot be empty.")

        return value

    # Prevent required fields from being explicitly set to null.
    @model_validator(mode="after")
    def check_required_fields(self):
        for field in ("full_name", "guardian_name", "phone"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")

        return self

    # Remove surrounding whitespace from names.
    @field_validator("full_name", "guardian_name")
    @classmethod
    def clean_names(cls, value):
        return value.strip() if value is not None else value

    # Convert an empty email into null.
    @field_validator("email", mode="before")
    @classmethod
    def empty_email(cls, value):
        return None if value == "" else value


class StudentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    guardian_name: str
    cnic: str | None
    roll_no: str | None
    date_of_birth: date | None
    gender: str | None
    phone: str
    guardian_phone: str | None
    email: str | None
    address: str | None
    admission_date: date
    is_active: bool
    created_by_id: uuid.UUID
    created_at: datetime
    updated_at: datetime