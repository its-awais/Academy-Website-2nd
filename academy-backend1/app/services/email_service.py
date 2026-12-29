"""Transactional email through Resend's HTTP API."""
import logging

import httpx

from app.core.errors import AppError
from config import setting

RESEND_URL = "https://api.resend.com/emails"
log = logging.getLogger("academy")


def is_configured() -> bool:
    return bool(setting.RESEND_API_KEY and setting.EMAIL_FROM)


async def send(to: str, subject: str, text: str) -> None:
    if not is_configured():
        raise AppError(503, "not_configured", "Email is not available yet")
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(RESEND_URL, headers={"Authorization": f"Bearer {setting.RESEND_API_KEY}"},
                                  json={"from": setting.EMAIL_FROM, "to": [to], "subject": subject, "text": text})
            r.raise_for_status()
    except httpx.HTTPError as exc:
        # Never log the message body: it contains the code.
        log.error("Resend request failed: %s", type(exc).__name__)
        raise AppError(502, "email_failed", "We couldn't send the email. Please try again.")


async def send_code(to: str, code: str, purpose: str) -> None:
    what = "reset your password" if purpose == "password_reset" else "verify your email"
    await send(to, f"Your code to {what}",
               f"Your code to {what} is {code}\n\nIt expires in 10 minutes. If you did not request it, ignore this email.")


async def send_account_exists(to: str) -> None:
    await send(to, "You already have an account",
               f"Someone tried to create an account with this email address, but one already exists.\n\n"
               f"Log in at {setting.FRONTEND_URL.rstrip('/')}/login, or choose 'Forgot password?' there.\n"
               f"If this wasn't you, ignore this email.")
