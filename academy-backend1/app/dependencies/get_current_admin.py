from fastapi import Depends
from app.core.errors import AppError
from app.dependencies.auth import get_ready_user
from app.models.User import Role, User


async def get_current_admin(current_user: User = Depends(get_ready_user)) -> User:
    if current_user.role != Role.admin:
        raise AppError(403, "forbidden", "Admin privileges required")
    return current_user
