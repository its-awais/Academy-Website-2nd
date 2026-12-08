from pydantic import BaseModel, EmailStr, Field, field_validator
from app.Schema.User import UserRead, _strong
from typing import Literal


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    portal: Literal["admin", "staff"]  # which login page was used; the server enforces it against the account role


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str
    _check = field_validator("new_password")(_strong)


class MeResponse(BaseModel):
    user: UserRead
    permissions: list[str]
