
import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean, CheckConstraint, Date, DateTime, ForeignKey,
    Index, String, Text, func, text
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Student(Base):
    __tablename__ = "students"

    __table_args__ = (
        CheckConstraint(
            "gender IS NULL OR gender IN ('male', 'female', 'other')",
            name="ck_students_gender",
        ),
        Index("ix_students_full_name", "full_name"),
        Index("ix_students_phone", "phone"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )

    full_name: Mapped[str] = mapped_column(String(120))
    cnic: Mapped[str | None] = mapped_column(
        String(15), nullable=True, unique=True
    )
    roll_no: Mapped[str | None] = mapped_column(
        String(50), nullable=True
    )
    guardian_name: Mapped[str] = mapped_column(String(120))

    date_of_birth: Mapped[date | None] = mapped_column(
        Date, nullable=True
    )

    gender: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )

    phone: Mapped[str] = mapped_column(String(30))
    guardian_phone: Mapped[str | None] = mapped_column(
        String(30), nullable=True
    )

    email: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )

    address: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    admission_date: Mapped[date] = mapped_column(
        Date, server_default=func.current_date()
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean, default=True, server_default=text("true")
    )

    created_by_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT")
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )
