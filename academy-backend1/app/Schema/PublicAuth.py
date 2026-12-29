import uuid
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from app.Schema.User import _strong

Email = Annotated[EmailStr, AfterValidator(str.lower), Field(max_length=255)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
Password = Annotated[str, AfterValidator(_strong)]
Code = Annotated[str, StringConstraints(pattern=r"^\d{6}$")]
Token = Annotated[str, Field(min_length=1, max_length=2048)]


class SignupRequest(BaseModel):
    full_name: Name
    email: Email
    password: Password
    turnstile_token: Token


class PublicLoginRequest(BaseModel):
    email: Email
    password: str = Field(min_length=1, max_length=128)
    turnstile_token: Token


class ForgotPasswordRequest(BaseModel):
    email: Email
    turnstile_token: Token


class VerifyRequest(BaseModel):
    challenge_id: uuid.UUID
    code: Code


class ResendRequest(BaseModel):
    challenge_id: uuid.UUID


class ResetPasswordRequest(VerifyRequest):
    password: Password


class SocialStartRequest(BaseModel):
    next: str | None = Field(default=None, max_length=500)


class SocialEmailRequest(BaseModel):
    email: Email


class SocialStartResponse(BaseModel):
    authorization_url: str


class Challenge(BaseModel):
    challenge_id: uuid.UUID
    email: str
    expires_in: int
    resend_in: int


class SocialPending(BaseModel):
    provider: Literal["google", "facebook"]
    email: str | None
    full_name: str
    next: str


class AuthConfig(BaseModel):
    email_signup: bool
    email_login: bool
    password_reset: bool
    google: bool
    facebook: bool


class Account(BaseModel):
    """Everything a public account may see about itself. No role, permissions or student data."""
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    full_name: str
    email: str
    has_password: bool
    providers: list[str]


class ProfileUpdate(BaseModel):
    full_name: Name
