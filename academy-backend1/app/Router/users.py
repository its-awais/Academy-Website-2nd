import uuid
from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.Schema.Common import Page
from app.Schema.User import PasswordReset, UserCreate, UserRead, UserUpdate
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.pagination import PageParams, page_params
from app.dependencies.require_permission import require_permission
from app.models.User import Role, User
from app.repositories import user_repository
from app.services import user_service

router = APIRouter(prefix="/users", tags=["Users"])
admin_only = require_permission(Permission.USERS_MANAGE)


@router.get("", response_model=Page[UserRead])
async def list_users(q: str | None = Query(None, max_length=100), role: Role | None = None,
                     is_active: bool | None = None, p: PageParams = Depends(page_params),
                     _: User = Depends(admin_only), db: AsyncSession = Depends(get_async_session)):
    rows, total = await user_repository.list_users(db, q=q, role=role, is_active=is_active, offset=p.offset, limit=p.page_size)
    return Page[UserRead](items=rows, total=total, page=p.page, page_size=p.page_size)


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
async def create_subadmin(data: UserCreate, request: Request, actor: User = Depends(admin_only),
                          db: AsyncSession = Depends(get_async_session)):
    return await user_service.create_subadmin(db, actor, full_name=data.full_name, email=data.email,
                                              temporary_password=data.temporary_password, request_id=request.state.request_id)


@router.patch("/{user_id}", response_model=UserRead)
async def update_user(user_id: uuid.UUID, data: UserUpdate, request: Request, actor: User = Depends(admin_only),
                      db: AsyncSession = Depends(get_async_session)):
    return await user_service.update_user(db, actor, user_id, full_name=data.full_name, request_id=request.state.request_id)


@router.post("/{user_id}/deactivate", response_model=UserRead)
async def deactivate(user_id: uuid.UUID, request: Request, actor: User = Depends(admin_only),
                     db: AsyncSession = Depends(get_async_session)):
    return await user_service.set_active(db, actor, user_id, active=False, request_id=request.state.request_id)


@router.post("/{user_id}/reactivate", response_model=UserRead)
async def reactivate(user_id: uuid.UUID, request: Request, actor: User = Depends(admin_only),
                     db: AsyncSession = Depends(get_async_session)):
    return await user_service.set_active(db, actor, user_id, active=True, request_id=request.state.request_id)


@router.post("/{user_id}/reset-password", response_model=UserRead)
async def reset_password(user_id: uuid.UUID, data: PasswordReset, request: Request, actor: User = Depends(admin_only),
                         db: AsyncSession = Depends(get_async_session)):
    return await user_service.reset_password(db, actor, user_id, temporary_password=data.temporary_password,
                                             request_id=request.state.request_id)
