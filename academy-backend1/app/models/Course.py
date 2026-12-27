import uuid
from datetime import datetime
from decimal import Decimal
from sqlalchemy import Boolean, CheckConstraint, DateTime, Integer, Numeric, SmallInteger, String, Text, func, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Course(Base):
    __tablename__ = "courses"
    __table_args__ = (CheckConstraint("standard_fee IS NULL OR standard_fee >= 0",  name="ck_courses_fee_nonneg", ),
    CheckConstraint("admission_fee >= 0",name="ck_courses_admission_fee_nonneg",),)
    admission_fee: Mapped[Decimal] = mapped_column(Numeric(12, 2),default=Decimal("0.00"), server_default=text("0"),)
    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    slug: Mapped[str] = mapped_column(String(140), unique=True, index=True)
    duration_months: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)  # numeric, for filtering/progress
    duration_label: Mapped[str] = mapped_column(String(60))  # what visitors read, e.g. "2–3 months"
    description: Mapped[str] = mapped_column(Text, default="", server_default="")
    standard_fee: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)  # Admin-only; never public
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("true"))
    sort_order: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
