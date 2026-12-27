
import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError
from app.core.errors import AppError
from app.models.Enrollment import Enrollment
from app.models.User import User
from app.repositories import enrollment_respository as repo
from app.repositories import course_repository
from app.repositories import student_repository
from app.Schema.Enrollment import EnrollmentCreate, EnrollmentStatusUpdate
from app.services import audit_service



# Creates a simple dictionary snapshot of enrollment data for audit logs.
def _snapshot(enrollment: Enrollment) -> dict:
    return {
        "student_id": str(enrollment.student_id),
        "course_id": str(enrollment.course_id),
        "enrollment_date": enrollment.enrollment_date.isoformat()
        if enrollment.enrollment_date else None,
        "course_fee": str(enrollment.course_fee),
        "admission_fee": str(enrollment.admission_fee),
        "discount_amount": str(enrollment.discount_amount),
        "total_fee": str(enrollment.total_fee),
        "status": enrollment.status,
    }


# Finds an enrollment or raises a 404 error.
async def _get(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> Enrollment:
    enrollment = await repo.get_by_id(db, enrollment_id)

    if enrollment is None:
        raise AppError(404, "not_found", "Enrollment not found")

    return enrollment


# Creates an enrollment after validating the student, course, and fees.
async def create_enrollment(
    db: AsyncSession,
    actor: User,
    data: EnrollmentCreate,
    request_id: str | None,
) -> Enrollment:

    student = await student_repository.get_by_id(db, data.student_id)

    if student is None:
        raise AppError(404, "not_found", "Student not found")

    if not student.is_active:
        raise AppError(400, "invalid_student", "Cannot enroll an inactive student")

    course = await course_repository.get_by_id(db, data.course_id)

    if course is None:
        raise AppError(404, "not_found", "Course not found")

    if not course.is_active:
        raise AppError(400, "invalid_course", "Cannot enroll in an inactive course")

    existing = await repo.get_by_student_course(
        db,
        data.student_id,
        data.course_id,
    )

    if existing is not None:
        raise AppError(409, "already_enrolled", "Student is already enrolled in this course")

    if course.standard_fee is None:
        raise AppError(400, "missing_course_fee", "Course fee must be configured before enrollment")

    course_fee = course.standard_fee
    admission_fee = course.admission_fee
    discount_amount = data.discount_amount

    original_total = course_fee + admission_fee

    if discount_amount > original_total:
        raise AppError(400, "invalid_discount", "Discount cannot exceed the total fees")

    total_fee = original_total - discount_amount

    enrollment = Enrollment(
        student_id=student.id,
        course_id=course.id,
        course_fee=course_fee,
        admission_fee=admission_fee,
        discount_amount=discount_amount,
        total_fee=total_fee,
        created_by_id=actor.id,
    )

    await repo.create(db, enrollment)

    audit_service.record(
        db,
        actor=actor,
        action="enrollment.created",
        entity_type="enrollment",
        entity_id=str(enrollment.id),
        new=_snapshot(enrollment),
        request_id=request_id,
    )

    await db.commit()
    enrollment = await repo.get_by_id(db, enrollment.id)

    return enrollment


# Changes an enrollment status and records the change in the audit log.
# Changes an enrollment status and records the change in the audit log.
async def update_enrollment_status(
    db: AsyncSession,
    actor: User,
    enrollment_id: uuid.UUID,
    data: EnrollmentStatusUpdate,
    request_id: str | None,
) -> Enrollment:

    enrollment = await _get(db, enrollment_id)

    if enrollment.status == data.status:
        return enrollment

    old = _snapshot(enrollment)
    enrollment.status = data.status

    try:
        audit_service.record(
            db,
            actor=actor,
            action="enrollment.status_updated",
            entity_type="enrollment",
            entity_id=str(enrollment.id),
            old=old,
            new=_snapshot(enrollment),
            request_id=request_id,
        )

        await db.commit()

    except IntegrityError:
        await db.rollback()
        raise AppError(
            409,
            "already_enrolled",
            "Another non-cancelled enrollment already exists for this student and course",
        )

    await db.refresh(enrollment)

    return enrollment
