
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.Course import Course
from app.models.User import User
from app.repositories import course_repository as repo
from app.Schema.Course import (
    AdminCourseCreate,
    AdminCourseUpdate,
    CourseFeesUpdate,
)
from app.services import audit_service


# Creates a dictionary snapshot of course information for audit logging.
def _snapshot(course: Course) -> dict:
    return {
        "name": course.name,
        "slug": course.slug,
        "duration_months": course.duration_months,
        "duration_label": course.duration_label,
        "description": course.description,
        "standard_fee": str(course.standard_fee) if course.standard_fee is not None else None,
        "admission_fee": str(course.admission_fee),
        "is_active": course.is_active,
        "sort_order": course.sort_order,
    }


# Finds a course by ID or raises a 404 error if it does not exist.
async def _get(db: AsyncSession, course_id: uuid.UUID) -> Course:
    course = await repo.get_by_id(db, course_id)

    if course is None:
        raise AppError(404, "not_found", "Course not found")

    return course


# Checks whether a course name or slug is already used by another course.
async def _check_duplicates(
    db: AsyncSession,
    name: str | None = None,
    slug: str | None = None,
    exclude_id: uuid.UUID | None = None,
) -> None:
    if name:
        existing = await repo.get_by_name(db, name)

        if existing and existing.id != exclude_id:
            raise AppError(
                409,
                "duplicate_course_name",
                "A course with this name already exists",
            )

    if slug:
        existing = await repo.get_by_slug(db, slug)

        if existing and existing.id != exclude_id:
            raise AppError(
                409,
                "duplicate_course_slug",
                "A course with this slug already exists",
            )


# Creates a new course and records its creation in the audit log.
async def create_course(
    db: AsyncSession,
    actor: User,
    data: AdminCourseCreate,
    request_id: str | None,
) -> Course:
    await _check_duplicates(db, name=data.name, slug=data.slug)

    course = Course(**data.model_dump())

    db.add(course)
    await db.flush()

    audit_service.record(
        db,
        actor=actor,
        action="course.created",
        entity_type="course",
        entity_id=str(course.id),
        new=_snapshot(course),
        request_id=request_id,
    )

    await db.commit()
    await db.refresh(course)

    return course


# Updates course details without changing its fees.
async def update_course(
    db: AsyncSession,
    actor: User,
    course_id: uuid.UUID,
    data: AdminCourseUpdate,
    request_id: str | None,
) -> Course:
    course = await _get(db, course_id)

    changes = data.model_dump(exclude_unset=True)

    if not changes:
        return course

    await _check_duplicates(
        db,
        name=changes.get("name"),
        slug=changes.get("slug"),
        exclude_id=course.id,
    )

    old = _snapshot(course)

    for field, value in changes.items():
        setattr(course, field, value)

    audit_service.record(
        db,
        actor=actor,
        action="course.updated",
        entity_type="course",
        entity_id=str(course.id),
        old=old,
        new=_snapshot(course),
        request_id=request_id,
    )

    await db.commit()
    await db.refresh(course)

    return course


# Updates admission and standard course fees separately from course details.
async def update_course_fees(
    db: AsyncSession,
    actor: User,
    course_id: uuid.UUID,
    data: CourseFeesUpdate,
    request_id: str | None,
) -> Course:
    course = await _get(db, course_id)

    changes = data.model_dump(exclude_unset=True)

    if not changes:
        return course

    old = _snapshot(course)

    for field, value in changes.items():
        setattr(course, field, value)

    audit_service.record(
        db,
        actor=actor,
        action="course.fees_updated",
        entity_type="course",
        entity_id=str(course.id),
        old=old,
        new=_snapshot(course),
        request_id=request_id,
    )

    await db.commit()
    await db.refresh(course)

    return course


# Activates or deactivates a course and records the change.
async def set_active(
    db: AsyncSession,
    actor: User,
    course_id: uuid.UUID,
    active: bool,
    request_id: str | None,
) -> Course:
    course = await _get(db, course_id)

    if course.is_active == active:
        return course

    old = _snapshot(course)
    course.is_active = active

    audit_service.record(
        db,
        actor=actor,
        action="course.activated" if active else "course.deactivated",
        entity_type="course",
        entity_id=str(course.id),
        old=old,
        new=_snapshot(course),
        request_id=request_id,
    )

    await db.commit()
    await db.refresh(course)

    return course
