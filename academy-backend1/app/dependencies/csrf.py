import secrets
from fastapi import Request
from app.core.cookies import CSRF
from app.core.errors import AppError
from config import setting

_SAFE = {"GET", "HEAD", "OPTIONS"}


def verify_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if origin and origin not in setting.CORS_ORIGINS:
        raise AppError(403, "origin_not_allowed", "Request origin is not allowed")


async def csrf_protect(request: Request) -> None:
    if request.method in _SAFE:
        return
    verify_origin(request)
    cookie, header = request.cookies.get(CSRF), request.headers.get("X-CSRF-Token")
    if not cookie or not header or not secrets.compare_digest(cookie, header):
        raise AppError(403, "csrf_failed", "Missing or invalid CSRF token")
