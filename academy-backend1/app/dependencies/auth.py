from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.cookies import ACCESS
from app.core.errors import AppError
from app.core.security import decode_access_token
from app.database import get_async_session
from app.dependencies.csrf import csrf_protect
from app.models.User import User
from app.repositories import user_repository


async def get_current_user(request: Request, db: AsyncSession = Depends(get_async_session),
                           _csrf: None = Depends(csrf_protect)) -> User:
    token = request.cookies.get(ACCESS)
    payload = decode_access_token(token) if token else None
    if not payload:
        raise AppError(401, "not_authenticated", "Not authenticated")
    user = await user_repository.get_by_id(db, payload["sub"])
    if user is None or not user.is_active:  # deactivation takes effect immediately
        raise AppError(401, "not_authenticated", "Not authenticated")
    return user


async def get_ready_user(user: User = Depends(get_current_user)) -> User:
    """Like get_current_user, but blocks accounts that still must change their temporary password."""
    if user.must_change_password:
        raise AppError(403, "password_change_required", "You must change your temporary password first")
    return user
