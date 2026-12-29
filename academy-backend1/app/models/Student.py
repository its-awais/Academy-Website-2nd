
import uuid
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Student(Base):
    __tablename__ = "students"

    __table_args__ = (
        CheckConstraint(
            "gender IN ('male', 'female', 'other')",
            name="ck_students_gender",
        ),
        CheckConstraint(
            "cnic ~ '^[0-9]{13}$'",
            name="ck_students_cnic",
        ),
        CheckConstraint(
            "roll_no ~ '^[A-Za-z0-9]{1,15}$'",
            name="ck_students_roll_no",
        ),
        CheckConstraint(
            "phone ~ '^[0-9]{11}$'",
            name="ck_students_phone",
        ),
        CheckConstraint(
            "guardian_phone ~ '^[0-9]{11}$'",
            name="ck_students_guardian_phone",
        ),
        Index("ix_students_full_name", "full_name"),
        Index("ix_students_phone", "phone"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    full_name: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
    )

    cnic: Mapped[str] = mapped_column(
        String(13),
        nullable=False,
        unique=True,
    )

    roll_no: Mapped[str] = mapped_column(
        String(15),
        nullable=False,
    )

    guardian_name: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
    )

    date_of_birth: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    gender: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    phone: Mapped[str] = mapped_column(
        String(11),
        nullable=False,
    )

    guardian_phone: Mapped[str] = mapped_column(
        String(11),
        nullable=False,
    )

    email: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    address: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    admission_date: Mapped[date] = mapped_column(
        Date,
        nullable=False,
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        default=True,
        server_default=text("true"),
        nullable=False,
    )

    created_by_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
