
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Auth import LoginRequest, ChangePasswordRequest, MeResponse
from app.Schema.Common import Message
from app.core.cookies import REFRESH, clear_auth_cookies, set_auth_cookies
from app.core.permissions import permissions_for
from app.database import get_async_session
from app.dependencies.auth import get_current_user
from app.dependencies.csrf import csrf_protect, verify_origin
from app.models.User import User
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=MeResponse)
async def login(
    data: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_async_session),
):
    verify_origin(request)  # reject logins that come from a foreign website
    user, access, refresh_token, csrf = await auth_service.login(
        db,
        data.email,
        data.password,
        request.state.request_id,
        portal=data.portal,
    )

    set_auth_cookies(response, access, refresh_token, csrf)

    return MeResponse(
        user=user,
        permissions=permissions_for(user.role),
    )


@router.get("/me", response_model=MeResponse)
async def me(user: User = Depends(get_current_user)):
    return MeResponse(user=user, permissions=permissions_for(user.role))


@router.post("/refresh", response_model=MeResponse, dependencies=[Depends(csrf_protect)])
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_async_session),
):
    user, access, new_refresh, csrf = await auth_service.refresh(
        db,
        request.cookies.get(REFRESH),
        request.state.request_id,
    )
    set_auth_cookies(response, access, new_refresh, csrf)
    return MeResponse(user=user, permissions=permissions_for(user.role))


@router.post("/logout", response_model=Message, dependencies=[Depends(csrf_protect)])
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_async_session),
):
    await auth_service.logout(db, request.cookies.get(REFRESH))
    clear_auth_cookies(response)
    return Message(message="Logged out")


@router.post("/change-password", response_model=MeResponse)
async def change_password(
    data: ChangePasswordRequest,
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
):
    access, refresh_token, csrf = await auth_service.change_password(
        db,
        user,
        data.current_password,
        data.new_password,
        request.state.request_id,
    )
    set_auth_cookies(response, access, refresh_token, csrf)
    return MeResponse(user=user, permissions=permissions_for(user.role))
