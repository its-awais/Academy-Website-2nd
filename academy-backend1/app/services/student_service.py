
import uuid

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.Student import Student
from app.models.User import User
from app.repositories import student_repository as repo
from app.Schema.Student import StudentCreate, StudentUpdate
from app.services import audit_service


def _snapshot(student: Student) -> dict:
    return {
        "full_name": student.full_name,
        "guardian_name": student.guardian_name,
        "date_of_birth": (
            student.date_of_birth.isoformat()
            if student.date_of_birth else None
        ),
        "gender": student.gender,
        "phone": student.phone,
        "guardian_phone": student.guardian_phone,
        "email": student.email,
        "address": student.address,
        "admission_date": student.admission_date.isoformat(),
        "is_active": student.is_active,
    }


# Converts database uniqueness errors into safe application errors.
async def _handle_integrity_error(
    db: AsyncSession,
    error: IntegrityError,
) -> None:
    await db.rollback()

    original = error.orig
    constraint_name = getattr(original, "constraint_name", None)

    if constraint_name is None:
        diagnostic = getattr(original, "diag", None)
        constraint_name = getattr(diagnostic, "constraint_name", None)

    if constraint_name and "cnic" in constraint_name.lower():
        raise AppError(
            409,
            "duplicate_cnic",
            "A student with this CNIC is already registered.",
        )

    raise AppError(
        409,
        "duplicate_student_data",
        "A student with the submitted unique information already exists.",
    )


async def _get(db: AsyncSession, student_id: uuid.UUID) -> Student:
    student = await repo.get_by_id(db, student_id)

    if student is None:
        raise AppError(404, "not_found", "Student not found")

    return student


async def create_student(
    db: AsyncSession,
    actor: User,
    data: StudentCreate,
    request_id: str | None,
) -> Student:

    # Check for an existing CNIC before attempting insertion.
    existing_student = await repo.get_by_cnic(db, data.cnic)

    if existing_student:
        raise AppError(
            409,
            "duplicate_cnic",
            "A student with this CNIC is already registered.",
        )

    student = Student(
        **data.model_dump(exclude_none=True),
        created_by_id=actor.id,
    )

    db.add(student)

    try:
        await db.flush()
    except IntegrityError as error:
        # Handles concurrent requests and database-level constraints.
        await _handle_integrity_error(db, error)

    audit_service.record(
        db,
        actor=actor,
        action="student.created",
        entity_type="student",
        entity_id=str(student.id),
        new=_snapshot(student),
        request_id=request_id,
    )

    await db.commit()
    await db.refresh(student)

    return student


async def update_student(
    db: AsyncSession,
    actor: User,
    student_id: uuid.UUID,
    data: StudentUpdate,
    request_id: str | None,
) -> Student:

    student = await _get(db, student_id)

    changes = data.model_dump(exclude_unset=True)

    if not changes:
        return student

    # Prevent changing a student's CNIC to another student's CNIC.
    if changes.get("cnic") is not None:
        existing_student = await repo.get_by_cnic(
            db,
            changes["cnic"],
            exclude_id=student.id,
        )

        if existing_student:
            raise AppError(
                409,
                "duplicate_cnic",
                "Another student is already registered with this CNIC.",
            )

    old = _snapshot(student)

    for field, value in changes.items():
        setattr(student, field, value)

    audit_service.record(
        db,
        actor=actor,
        action="student.updated",
        entity_type="student",
        entity_id=str(student.id),
        old=old,
        new=_snapshot(student),
        request_id=request_id,
    )

    try:
        await db.commit()
    except IntegrityError as error:
        await _handle_integrity_error(db, error)

    await db.refresh(student)

    return student


async def set_active(
    db: AsyncSession,
    actor: User,
    student_id: uuid.UUID,
    active: bool,
    request_id: str | None,
) -> Student:

    student = await _get(db, student_id)

    if student.is_active == active:
        return student

    old = _snapshot(student)
    student.is_active = active

    audit_service.record(
        db,
        actor=actor,
        action="student.activated" if active else "student.deactivated",
        entity_type="student",
        entity_id=str(student.id),
        old=old,
        new=_snapshot(student),
        request_id=request_id,
    )

    await db.commit()
    await db.refresh(student)

    return student