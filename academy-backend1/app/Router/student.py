#Defines student API endpoints and enforces permissions for Admin and Subadmin

import uuid
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Common import Page
from app.Schema.Student import StudentCreate, StudentRead, StudentUpdate
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.pagination import PageParams, page_params
from app.dependencies.require_permission import require_permission
from app.models.User import User
from app.repositories import student_repository
from app.services import student_service

router = APIRouter(prefix="/students", tags=["Students"])


@router.get("", response_model=Page[StudentRead])
async def list_students(
    q: str | None = Query(None, max_length=100),
    is_active: bool | None = None,
    p: PageParams = Depends(page_params),
    _: User = Depends(require_permission(Permission.STUDENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    rows, total = await student_repository.list_students(
        db, q=q, is_active=is_active,
        offset=p.offset, limit=p.page_size
    )

    return Page[StudentRead](
        items=rows,
        total=total,
        page=p.page,
        page_size=p.page_size,
    )


@router.get("/{student_id}", response_model=StudentRead)
async def get_student(
    student_id: uuid.UUID,
    _: User = Depends(require_permission(Permission.STUDENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    return await student_service._get(db, student_id)


@router.post("", response_model=StudentRead, status_code=201)
async def create_student(
    data: StudentCreate,
    request: Request,
    actor: User = Depends(require_permission(Permission.STUDENTS_CREATE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await student_service.create_student(
        db, actor, data, request.state.request_id
    )


@router.patch("/{student_id}", response_model=StudentRead)
async def update_student(
    student_id: uuid.UUID,
    data: StudentUpdate,
    request: Request,
    actor: User = Depends(require_permission(Permission.STUDENTS_UPDATE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await student_service.update_student(
        db, actor, student_id, data, request.state.request_id
    )


@router.post("/{student_id}/deactivate", response_model=StudentRead)
async def deactivate_student(
    student_id: uuid.UUID,
    request: Request,
    actor: User = Depends(require_permission(Permission.STUDENTS_DEACTIVATE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await student_service.set_active(
        db, actor, student_id, False, request.state.request_id
    )


@router.post("/{student_id}/reactivate", response_model=StudentRead)
async def reactivate_student(
    student_id: uuid.UUID,
    request: Request,
    actor: User = Depends(require_permission(Permission.STUDENTS_DEACTIVATE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await student_service.set_active(
        db, actor, student_id, True, request.state.request_id
    )
