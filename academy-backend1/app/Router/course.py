
import uuid
from decimal import Decimal
from typing import Literal

from sqlalchemy import select

from app.core.errors import AppError
from app.models.Course import Course
from app.repositories import enrollment_respository, payment_repository
from app.services import payment_service

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Common import Page
from app.Schema.Course import (
    AdminCourseCreate,
    AdminCourseUpdate,
    CourseFeesUpdate,
    CourseRead,
    CourseListRead,
    CourseStudentRead,
)
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.pagination import PageParams, page_params
from app.dependencies.require_permission import require_permission
from app.models.User import User
from app.repositories import course_repository
from app.services import course_service


router = APIRouter(prefix="/courses", tags=["Courses"])



# Lists courses with search, status filtering, and pagination.
# Lists courses with active student counts.
@router.get("", response_model=Page[CourseListRead])
async def list_courses(
    q: str | None = Query(None, max_length=120),
    is_active: bool | None = None,
    p: PageParams = Depends(page_params),
    _: User = Depends(require_permission(Permission.COURSES_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    rows, total = await course_repository.list_all(
        db,
        q=q,
        is_active=is_active,
        offset=p.offset,
        limit=p.page_size,
    )

    counts = await course_repository.get_active_student_counts(
        db,
        course_ids=[course.id for course in rows],
    )

    items = [
        CourseListRead(
            **CourseRead.model_validate(course).model_dump(),
            active_student_count=counts.get(course.id, 0),
        )
        for course in rows
    ]

    return Page[CourseListRead](
        items=items,
        total=total,
        page=p.page,
        page_size=p.page_size,
    )


# Lists students enrolled in a course with their payment summaries.
@router.get(
    "/{course_id}/students",
    response_model=Page[CourseStudentRead],
)
async def list_course_students(
    course_id: uuid.UUID,
    q: str | None = Query(None, max_length=100),
    status: Literal[
        "active", "completed", "cancelled"
    ] = "active",
    p: PageParams = Depends(page_params),
    _: User = Depends(
        require_permission(Permission.ENROLLMENTS_VIEW)
    ),
    db: AsyncSession = Depends(get_async_session),
):
    # Check that the requested course exists.
    existing_course_id = await db.scalar(
        select(Course.id).where(Course.id == course_id)
    )

    if existing_course_id is None:
        raise AppError(
            404,
            "not_found",
            "Course not found",
        )

    # Retrieve the matching enrollments and their student records.
    rows, total = await enrollment_respository.list_enrollments(
        db,
        q=q,
        status=status,
        course_id=course_id,
        offset=p.offset,
        limit=p.page_size,
    )

    # Retrieve payment totals for this page in one query.
    payment_totals = (
        await payment_repository.get_total_paid_by_enrollment_ids(
            db,
            enrollment_ids=[row.id for row in rows],
        )
    )

    items = []

    for enrollment in rows:
        amount_paid = payment_totals.get(
            enrollment.id,
            Decimal("0.00"),
        )

        balance = enrollment.total_fee - amount_paid

        items.append(
            CourseStudentRead(
                student_id=enrollment.student_id,
                student_name=enrollment.student.full_name,
                roll_no=enrollment.student.roll_no,
                phone=enrollment.student.phone,
                enrollment_id=enrollment.id,
                enrollment_date=enrollment.enrollment_date,
                status=enrollment.status,
                total_fee=enrollment.total_fee,
                amount_paid=amount_paid,
                balance=balance,
                payment_status=payment_service._payment_status(
                    enrollment.total_fee,
                    amount_paid,
                ),
            )
        )

    return Page[CourseStudentRead](
        items=items,
        total=total,
        page=p.page,
        page_size=p.page_size,
    )
# Creates a course; only users with course-management permission can do this.
# Creates a course; Admin and Subadmin can create courses.
@router.post("", response_model=CourseRead, status_code=201)
async def create_course(
    data: AdminCourseCreate,
    request: Request,
    db: AsyncSession = Depends(get_async_session),
    actor: User = Depends(
        require_permission(Permission.COURSES_CREATE)
    ),
):
    return await course_service.create_course(
        db,
        actor,
        data,
        request.state.request_id,
    )


# Updates course details without changing its fees.
@router.patch("/{course_id}", response_model=CourseRead)
async def update_course(
    course_id: uuid.UUID,
    data: AdminCourseUpdate,
    request: Request,
    db: AsyncSession = Depends(get_async_session),
    actor: User = Depends(require_permission(Permission.COURSES_MANAGE)),
):
    return await course_service.update_course(
        db,
        actor,
        course_id,
        data,
        request.state.request_id,
    )


# Updates course fees; only Admin users have this permission.
@router.patch("/{course_id}/fees", response_model=CourseRead)
async def update_course_fees(
    course_id: uuid.UUID,
    data: CourseFeesUpdate,
    request: Request,
    db: AsyncSession = Depends(get_async_session),
    actor: User = Depends(require_permission(Permission.COURSE_FEES_MANAGE)),
):
    return await course_service.update_course_fees(
        db,
        actor,
        course_id,
        data,
        request.state.request_id,
    )


# Activates or deactivates a course.
@router.patch("/{course_id}/status", response_model=CourseRead)
async def set_course_status(
    course_id: uuid.UUID,
    request: Request,
    is_active: bool = Query(...),
    db: AsyncSession = Depends(get_async_session),
    actor: User = Depends(require_permission(Permission.COURSES_MANAGE)),
):
    return await course_service.set_active(
        db,
        actor,
        course_id,
        is_active,
        request.state.request_id,
    )
