from pydantic import BaseModel, Field
from app.Schema.Public import AcademyInfo


class AcademyInfoUpdate(BaseModel):
    academy_name: str | None = Field(None, min_length=1, max_length=120)
    tagline: str | None = Field(None, max_length=200)
    about_text: str | None = Field(None, max_length=5000)
    address: str | None = Field(None, max_length=500)
    phone: str | None = Field(None, max_length=60)
    email: str | None = Field(None, max_length=255)
    opening_hours: str | None = Field(None, max_length=300)


__all__ = ["AcademyInfo", "AcademyInfoUpdate"]
