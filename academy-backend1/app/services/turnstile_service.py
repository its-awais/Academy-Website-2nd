import logging
from urllib.parse import urlparse

import httpx

from app.core.errors import AppError
from config import setting

SITEVERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
log = logging.getLogger("academy")


def is_configured() -> bool:
    return bool(setting.TURNSTILE_SECRET_KEY)


async def verify(token: str, action: str, remote_ip: str | None) -> None:
    """Fails closed: no key, no network or a bad answer all reject the request."""
    if not is_configured():
        raise AppError(503, "not_configured", "Sign-in with email is not available yet")
    data = {"secret": setting.TURNSTILE_SECRET_KEY, "response": token}
    if remote_ip:
        data["remoteip"] = remote_ip
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            result = (await client.post(SITEVERIFY, data=data)).raise_for_status().json()
    except (httpx.HTTPError, ValueError):
        log.exception("Turnstile verification request failed")
        raise AppError(503, "captcha_unavailable", "The security check is unavailable. Try again shortly.")
    hosts = setting.TURNSTILE_ALLOWED_HOSTNAMES or [urlparse(o).hostname for o in setting.CORS_ORIGINS]
    if not (result.get("success") and result.get("action") == action and result.get("hostname") in hosts):
        log.warning("Turnstile rejected: %s host=%s", result.get("error-codes"), result.get("hostname"))
        raise AppError(400, "captcha_failed", "The security check failed. Please try again.")
