import uuid
from datetime import date, datetime
from decimal import Decimal
# model imports 
from app.models.Student import Student
from app.models.Course import Course

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
class Enrollment(Base):
    __tablename__ = "enrollments"

    __table_args__ = (
        CheckConstraint(
            "course_fee >= 0 AND admission_fee >= 0",
            name="ck_enrollments_fees_nonneg",
        ),
        CheckConstraint(
            "discount_amount >= 0",
            name="ck_enrollments_discount_nonneg",
        ),
        CheckConstraint(
            "discount_amount <= course_fee + admission_fee",
            name="ck_enrollments_discount_limit",
        ),
        CheckConstraint(
            "total_fee = course_fee + admission_fee - discount_amount",
            name="ck_enrollments_total_fee",
        ),
        CheckConstraint(
            "status IN ('active', 'completed', 'cancelled')",
            name="ck_enrollments_status",
        ),
        Index(
            "uq_enrollments_student_course_not_cancelled",
            "student_id",
            "course_id",
            unique=True,
            postgresql_where=text("status != 'cancelled'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )

    student_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("students.id", ondelete="RESTRICT"),
        index=True,
    )

    course_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("courses.id", ondelete="RESTRICT"),
        index=True,
    )

    enrollment_date: Mapped[date] = mapped_column(
        Date, server_default=func.current_date()
    )

    course_fee: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False
    )

    admission_fee: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00")
    )

    discount_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=Decimal("0.00")
    )
    total_fee: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(20), default="active", server_default=text("'active'")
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
        onupdate=func.now(),
    )

    # Links this enrollment to its student record.
    student: Mapped["Student"] = relationship(lazy="select")

    # Links this enrollment to its course record.
    course: Mapped["Course"] = relationship()