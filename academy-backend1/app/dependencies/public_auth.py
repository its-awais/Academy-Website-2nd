import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.core.public_cookies import PUBLIC_ACCESS, PUBLIC_CSRF
from app.database import get_async_session
from app.dependencies.csrf import verify_origin
from app.models.PublicUser import PublicUser
from config import setting

# A distinct token type: staff dependencies only accept "access", these only "public_access".
_TYPE = "public_access"


def create_public_access_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": user_id, "type": _TYPE, "iat": now,
                       "exp": now + timedelta(minutes=setting.ACCESS_TOKEN_EXPIRE_MINUTES)},
                      setting.SECRET_KEY, algorithm=setting.ALGORITHM)


async def public_csrf_protect(request: Request) -> None:
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        return
    verify_origin(request)
    cookie, header = request.cookies.get(PUBLIC_CSRF), request.headers.get("X-CSRF-Token")
    if not cookie or not header or not secrets.compare_digest(cookie, header):
        raise AppError(403, "csrf_failed", "Missing or invalid CSRF token")


async def get_public_user(request: Request, db: AsyncSession = Depends(get_async_session),
                          _csrf: None = Depends(public_csrf_protect)) -> PublicUser:
    try:
        payload = jwt.decode(request.cookies.get(PUBLIC_ACCESS) or "", setting.SECRET_KEY, algorithms=[setting.ALGORITHM])
    except jwt.PyJWTError:
        payload = {}
    user = await db.get(PublicUser, payload["sub"]) if payload.get("type") == _TYPE else None
    if user is None or not user.is_active:
        raise AppError(401, "not_authenticated", "Not authenticated")
    return user
