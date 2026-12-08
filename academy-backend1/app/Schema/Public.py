from pydantic import BaseModel, ConfigDict


class PublicCourse(BaseModel):
    """Everything a website visitor may see about a course. No ids, no fees."""
    model_config = ConfigDict(from_attributes=True)
    slug: str
    name: str
    duration_label: str
    duration_months: int | None
    description: str


class AcademyInfo(BaseModel):
    academy_name: str
    tagline: str
    about_text: str
    address: str
    phone: str
    email: str
    opening_hours: str
