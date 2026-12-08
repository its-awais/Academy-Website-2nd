from fastapi import Depends
from app.core.errors import AppError
from app.core.permissions import Permission, has_permission
from app.dependencies.auth import get_ready_user
from app.models.User import User


def require_permission(*permissions: Permission):
    async def _dep(user: User = Depends(get_ready_user)) -> User:
        if not all(has_permission(user.role, p) for p in permissions):
            raise AppError(403, "forbidden", "You do not have permission to do this")
        return user
    return _dep
