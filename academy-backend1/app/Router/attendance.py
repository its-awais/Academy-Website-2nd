
# Defines attendance endpoints and enforces attendance permissions.

import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Attendance import (
    AttendanceCreate,
    AttendanceRead,
    AttendanceUpdate,
)
from app.Schema.Common import Page
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.pagination import PageParams, page_params
from app.dependencies.require_permission import require_permission
from app.models.User import User
from app.services import attendance_service


router = APIRouter(prefix="/attendance", tags=["Attendance"])


# Lists attendance records with optional filters and pagination.
@router.get("", response_model=Page[AttendanceRead])
async def list_attendance(
    attendance_date: date | None = None,
    status: str | None = Query(
        None,
        pattern="^(present|absent|leave)$",
    ),
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    p: PageParams = Depends(page_params),
    _: User = Depends(require_permission(Permission.ATTENDANCE_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    rows, total = await attendance_service.list_attendance(
        db,
        attendance_date=attendance_date,
        status=status,
        student_id=student_id,
        course_id=course_id,
        offset=p.offset,
        limit=p.page_size,
    )

    return Page[AttendanceRead](
        items=rows,
        total=total,
        page=p.page,
        page_size=p.page_size,
    )


# Marks attendance for an enrollment.
@router.post("", response_model=AttendanceRead, status_code=201)
async def mark_attendance(
    data: AttendanceCreate,
    request: Request,
    actor: User = Depends(
        require_permission(Permission.ATTENDANCE_MARK)
    ),
    db: AsyncSession = Depends(get_async_session),
):
    return await attendance_service.mark_attendance(
        db,
        actor,
        data,
        request.state.request_id,
    )


# Retrieves one attendance record using its UUID.
@router.get("/{attendance_id}", response_model=AttendanceRead)
async def get_attendance(
    attendance_id: uuid.UUID,
    _: User = Depends(require_permission(Permission.ATTENDANCE_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    return await attendance_service.get_attendance(db, attendance_id)


# Corrects an attendance record; only Admin has correction permission.
@router.patch("/{attendance_id}", response_model=AttendanceRead)
async def correct_attendance(
    attendance_id: uuid.UUID,
    data: AttendanceUpdate,
    request: Request,
    actor: User = Depends(
        require_permission(Permission.ATTENDANCE_CORRECT)
    ),
    db: AsyncSession = Depends(get_async_session),
):
    return await attendance_service.correct_attendance(
        db,
        actor,
        attendance_id,
        data,
        request.state.request_id,
    )
