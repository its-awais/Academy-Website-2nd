
import uuid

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
        "date_of_birth": student.date_of_birth.isoformat() if student.date_of_birth else None,
        "gender": student.gender,
        "phone": student.phone,
        "guardian_phone": student.guardian_phone,
        "email": student.email,
        "address": student.address,
        "admission_date": student.admission_date.isoformat(),
        "is_active": student.is_active,
    }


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
    student = Student(
        **data.model_dump(exclude_none=True),
        created_by_id=actor.id,
    )

    db.add(student)
    await db.flush()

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

    await db.commit()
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
