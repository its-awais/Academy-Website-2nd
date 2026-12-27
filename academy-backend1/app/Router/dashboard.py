
# Defines the dashboard endpoint and handles user authentication.

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_async_session
from app.dependencies.auth import get_ready_user
from app.models.User import User
from app.services import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


# Returns dashboard statistics available to the authenticated user.
@router.get("")
async def get_dashboard(
    db: AsyncSession = Depends(get_async_session),
    current_user: User = Depends(get_ready_user),
):
    return await dashboard_service.get_dashboard(db, current_user)
