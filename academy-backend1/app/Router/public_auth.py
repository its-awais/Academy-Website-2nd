import secrets
from datetime import datetime, timezone
from typing import Literal
from urllib.parse import urlencode

from fastapi import APIRouter, BackgroundTasks, Depends, Request, Response
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.Router.account import account_out
from app.Schema.Common import Message
from app.Schema.PublicAuth import (
    Account, AuthConfig, Challenge, ForgotPasswordRequest, PublicLoginRequest, ResendRequest,
    ResetPasswordRequest, SignupRequest, SocialEmailRequest, SocialPending, SocialStartRequest,
    SocialStartResponse, VerifyRequest)
from app.core.errors import AppError
from app.core.public_cookies import PUBLIC_ACCESS, PUBLIC_REFRESH, clear_public_cookies, set_public_cookies
from app.database import get_async_session
from app.dependencies.csrf import verify_origin
from app.dependencies.public_auth import get_public_user, public_csrf_protect
from app.models.PublicUser import PublicUser
from app.models.SocialIdentity import SocialIdentity
from app.repositories import public_account_repository as repo
from app.services import email_service, email_verification_service as codes
from app.services import public_auth_service as service, social_auth_service as social, turnstile_service
from config import setting

router = APIRouter(prefix="/public-auth", tags=["Public accounts"])
_COOKIE_PATH = "/api/v1/public-auth"
STATE_COOKIE, PENDING_COOKIE = "public_oauth_state", "public_social_pending"
Provider = Literal["google", "facebook"]


anonymous = [Depends(verify_origin)]  # no session yet, so reject foreign origins


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def _flow_cookie(response: Response, name: str, value: str) -> None:
    # Lax, not the session setting: the provider returns with a cross-site top-level navigation.
    response.set_cookie(name, value, max_age=600, httponly=True, secure=setting.COOKIE_SECURE,
                        samesite="lax", path=_COOKIE_PATH)


@router.get("/config", response_model=AuthConfig)
async def config():
    email, captcha = email_service.is_configured(), turnstile_service.is_configured()
    return AuthConfig(email_signup=email and captcha, email_login=captcha, password_reset=email and captcha,
                      google=social.is_configured("google"), facebook=social.is_configured("facebook"))


@router.post("/signup", response_model=Challenge, dependencies=anonymous)
async def signup(data: SignupRequest, request: Request, db: AsyncSession = Depends(get_async_session)):
    await turnstile_service.verify(data.turnstile_token, "signup", _ip(request))
    return await service.start_signup(db, data.full_name, data.email, data.password)


@router.post("/verify-email", response_model=Account, dependencies=anonymous)
async def verify_email(data: VerifyRequest, request: Request, response: Response,
                       db: AsyncSession = Depends(get_async_session)):
    user, session = await service.verify_email(db, data.challenge_id, data.code, request.state.request_id)
    set_public_cookies(response, *session)
    response.delete_cookie(PENDING_COOKIE, path=_COOKIE_PATH)
    return await account_out(db, user)


@router.post("/resend-code", response_model=Challenge, dependencies=anonymous)
async def resend_code(data: ResendRequest, background: BackgroundTasks, db: AsyncSession = Depends(get_async_session)):
    return await codes.resend(db, data.challenge_id, background)


@router.post("/login", response_model=Account, dependencies=anonymous)
async def login(data: PublicLoginRequest, request: Request, response: Response,
                db: AsyncSession = Depends(get_async_session)):
    await turnstile_service.verify(data.turnstile_token, "login", _ip(request))
    user, session = await service.login(db, data.email, data.password, request.state.request_id)
    set_public_cookies(response, *session)
    return await account_out(db, user)


@router.post("/refresh", response_model=Account, dependencies=[Depends(public_csrf_protect)])
async def refresh(request: Request, response: Response, db: AsyncSession = Depends(get_async_session)):
    user, session = await service.refresh(db, request.cookies.get(PUBLIC_REFRESH))
    set_public_cookies(response, *session)
    return await account_out(db, user)


@router.post("/logout", response_model=Message, dependencies=[Depends(public_csrf_protect)])
async def logout(request: Request, response: Response, db: AsyncSession = Depends(get_async_session)):
    await service.logout(db, request.cookies.get(PUBLIC_REFRESH))
    clear_public_cookies(response)
    return Message(message="Logged out")


@router.post("/forgot-password", response_model=Challenge, dependencies=anonymous)
async def forgot_password(data: ForgotPasswordRequest, request: Request, background: BackgroundTasks,
                          db: AsyncSession = Depends(get_async_session)):
    await turnstile_service.verify(data.turnstile_token, "forgot", _ip(request))
    return await service.forgot_password(db, data.email, background)


@router.post("/reset-password", response_model=Message, dependencies=anonymous)
async def reset_password(data: ResetPasswordRequest, request: Request, response: Response,
                         db: AsyncSession = Depends(get_async_session)):
    await service.reset_password(db, data.challenge_id, data.code, data.password, request.state.request_id)
    clear_public_cookies(response)
    return Message(message="Password changed. Log in with your new password.")


@router.post("/social/{provider}/start", response_model=SocialStartResponse, dependencies=anonymous)
async def social_start(provider: Provider, data: SocialStartRequest, response: Response):
    url, state = social.start(provider, data.next)
    _flow_cookie(response, STATE_COOKIE, state)
    return SocialStartResponse(authorization_url=url)


@router.post("/social/{provider}/link", response_model=SocialStartResponse)
async def social_link(provider: Provider, response: Response, user=Depends(get_public_user)):
    url, state = social.start(provider, "/account/profile", link_user_id=str(user.id))
    _flow_cookie(response, STATE_COOKIE, state)
    return SocialStartResponse(authorization_url=url)


def _redirect(path: str, **query) -> RedirectResponse:
    url = setting.FRONTEND_URL.rstrip("/") + path
    if query:
        url += ("&" if "?" in path else "?") + urlencode(query)
    response = RedirectResponse(url, status_code=303)
    response.delete_cookie(STATE_COOKIE, path=_COOKIE_PATH)
    return response


@router.get("/social/{provider}/callback", include_in_schema=False)
async def social_callback(provider: Provider, request: Request, code: str | None = None, state: str | None = None,
                          db: AsyncSession = Depends(get_async_session)):
    flow = social.unsign(request.cookies.get(STATE_COOKIE), "oauth_state")
    if (not flow or flow["provider"] != provider or not state
            or not secrets.compare_digest(flow["state"].encode(), state.encode())):
        return _redirect("/login", error="session_expired")
    linking = flow.get("link")
    failure_page = "/account/profile" if linking else "/login"
    if not code:  # the person pressed Cancel at the provider
        return _redirect(failure_page, error="cancelled")
    try:
        profile = await social.fetch_profile(provider, code, flow)
    except AppError:
        return _redirect(failure_page, error="provider_failed")

    identity = await repo.get_identity(db, provider, profile.user_id)

    if linking:
        # The same browser must still be logged in as the account that asked to link.
        try:
            user = await get_public_user(request, db)
        except AppError:
            return _redirect("/login", error="session_expired")
        if str(user.id) != linking:
            return _redirect("/login", error="session_expired")
        if identity and identity.public_user_id != user.id:
            return _redirect(failure_page, error="identity_in_use")
        if not identity:
            if provider in await repo.providers_for(db, user.id):
                return _redirect(failure_page, error="provider_already_linked")
            db.add(SocialIdentity(public_user_id=user.id, provider=provider, provider_user_id=profile.user_id))
            await db.commit()
        return _redirect(failure_page, linked=provider)

    if identity:
        user = await db.get(PublicUser, identity.public_user_id)
        if user is None or not user.is_active:
            return _redirect("/login", error="account_deactivated")
        session = service.issue_session(db, user)
        await db.commit()
        response = _redirect(flow["next"])
        set_public_cookies(response, *session)
        return response

    name = profile.name.strip()[:120] or "Academy visitor"
    if profile.email and profile.email_verified:
        if await repo.get_by_email(db, profile.email):
            return _redirect("/login", error="account_exists")  # never link on a matching email
        user = PublicUser(full_name=name, email=profile.email, is_active=True,
                                  email_verified_at=datetime.now(timezone.utc))
        db.add(user)
        await db.flush()
        db.add(SocialIdentity(public_user_id=user.id, provider=provider, provider_user_id=profile.user_id))
        session = service.issue_session(db, user)
        await db.commit()
        response = _redirect(flow["next"])
        set_public_cookies(response, *session)
        return response

    pending = social.sign({"provider": provider, "uid": profile.user_id, "name": name,
                           "email": profile.email, "next": flow["next"]}, "social_pending")
    response = _redirect("/verify-email", social=1)
    _flow_cookie(response, PENDING_COOKIE, pending)
    return response


def _pending(request: Request) -> dict:
    data = social.unsign(request.cookies.get(PENDING_COOKIE), "social_pending")
    if not data:
        raise AppError(400, "challenge_invalid", "Your sign-in expired. Please start again.")
    return data


@router.get("/social/pending", response_model=SocialPending)
async def social_pending(request: Request):
    d = _pending(request)
    return SocialPending(provider=d["provider"], email=d["email"], full_name=d["name"], next=d["next"])


@router.post("/social/email", response_model=Challenge, dependencies=anonymous)
async def social_email(data: SocialEmailRequest, request: Request, db: AsyncSession = Depends(get_async_session)):
    d = _pending(request)
    exists = await repo.get_by_email(db, data.email) is not None
    return await codes.create(db, purpose="social", email=data.email, decoy=exists,
                              full_name=d["name"], provider=d["provider"], provider_user_id=d["uid"])
