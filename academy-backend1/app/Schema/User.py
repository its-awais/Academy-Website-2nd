import uuid
from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
from app.core.security import check_password_strength
from app.models.User import Role


def _strong(value: str) -> str:
    problem = check_password_strength(value)
    if problem:
        raise ValueError(problem)
    return value


class UserCreate(BaseModel):
    """Admin creates Subadmin accounts. The role is not client-controlled."""
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    temporary_password: str

    _check = field_validator("temporary_password")(_strong)


class UserUpdate(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)


class PasswordReset(BaseModel):
    temporary_password: str
    _check = field_validator("temporary_password")(_strong)


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    full_name: str
    email: str
    role: Role
    is_active: bool
    must_change_password: bool
    last_login_at: datetime | None
    created_at: datetime
