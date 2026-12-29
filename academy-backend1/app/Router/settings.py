
from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Settings import AcademyInfo, AcademyInfoUpdate
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.require_permission import require_permission
from app.models.User import User
from app.services import settings_service


router = APIRouter(prefix="/settings", tags=["Settings"])

# Admin and Subadmin can read academy information.
settings_view = require_permission(Permission.SETTINGS_VIEW)

# Only Admin can modify academy settings.
settings_manage = require_permission(Permission.SETTINGS_MANAGE)


@router.get("/academy", response_model=AcademyInfo)
async def get_academy(
    _: User = Depends(settings_view),
    db: AsyncSession = Depends(get_async_session),
):
    """Return academy information to authorized staff."""
    return await settings_service.get_academy_info(db)


@router.patch("/academy", response_model=AcademyInfo)
async def update_academy(
    data: AcademyInfoUpdate,
    request: Request,
    actor: User = Depends(settings_manage),
    db: AsyncSession = Depends(get_async_session),
):
    """Update academy information. Requires Admin permission."""
    return await settings_service.update_academy_info(
        db,
        actor,
        data.model_dump(exclude_unset=True),
        request.state.request_id,
    )
