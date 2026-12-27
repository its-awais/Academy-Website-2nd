
# Defines enrollment API endpoints and enforces Admin/Subadmin permissions.

import uuid

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Common import Page
from app.Schema.Enrollment import (
    EnrollmentCreate,
    EnrollmentRead,
    EnrollmentStatusUpdate,
)
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.pagination import PageParams, page_params
from app.dependencies.require_permission import require_permission
from app.models.User import User
from app.repositories import enrollment_respository
from app.services import enrollment_service


router = APIRouter(prefix="/enrollments", tags=["Enrollments"])


# Lists enrollments with search, status filters, and pagination.
@router.get("", response_model=Page[EnrollmentRead])
async def list_enrollments(
    q: str | None = Query(None, max_length=100),
    status: str | None = Query(
        None, pattern="^(active|completed|cancelled)$"
    ),
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    p: PageParams = Depends(page_params),
    _: User = Depends(require_permission(Permission.ENROLLMENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    rows, total = await enrollment_respository.list_enrollments(
        db,
        q=q,
        status=status,
        student_id=student_id,
        course_id=course_id,
        offset=p.offset,
        limit=p.page_size,
    )

    return Page[EnrollmentRead](
        items=rows,
        total=total,
        page=p.page,
        page_size=p.page_size,
    )


# Retrieves one enrollment by its UUID.
@router.get("/{enrollment_id}", response_model=EnrollmentRead)
async def get_enrollment(
    enrollment_id: uuid.UUID,
    _: User = Depends(require_permission(Permission.ENROLLMENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    return await enrollment_service._get(db, enrollment_id)


# Creates an enrollment and allows both roles to apply a discount.
@router.post("", response_model=EnrollmentRead, status_code=201)
async def create_enrollment(
    data: EnrollmentCreate,
    request: Request,
    actor: User = Depends(require_permission(Permission.ENROLLMENTS_MANAGE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await enrollment_service.create_enrollment(
        db, actor, data, request.state.request_id
    )


# Updates an enrollment status.
@router.patch("/{enrollment_id}/status", response_model=EnrollmentRead)
async def update_enrollment_status(
    enrollment_id: uuid.UUID,
    data: EnrollmentStatusUpdate,
    request: Request,
    actor: User = Depends(require_permission(Permission.ENROLLMENTS_MANAGE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await enrollment_service.update_enrollment_status(
        db, actor, enrollment_id, data, request.state.request_id
    )
