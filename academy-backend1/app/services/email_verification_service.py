import hashlib
import hmac
import logging
import secrets
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import AppError
from app.models.EmailVerification import EmailVerification
from app.repositories import public_account_repository as repo
from app.services import email_service
from config import setting

CODE_TTL = timedelta(minutes=10)
RESEND_COOLDOWN = timedelta(seconds=60)
MAX_ATTEMPTS = 5            # wrong guesses per challenge (resending does not reset them)
MAX_SENDS_PER_HOUR = 5      # per email address, across all challenges
log = logging.getLogger("academy")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _hash(challenge_id: uuid.UUID, code: str) -> str:
    # Keyed hash: a leaked table alone is not enough to brute-force six digits.
    return hmac.new(setting.SECRET_KEY.encode(), f"{challenge_id}:{code}".encode(), hashlib.sha256).hexdigest()


def _new_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


async def _check_quota(db: AsyncSession, email: str, now: datetime) -> None:
    await repo.lock_email(db, email)
    total, last = await repo.sends_since(db, email, now - timedelta(hours=1))
    if last and now - last < RESEND_COOLDOWN:
        wait = max(1, int((RESEND_COOLDOWN - (now - last)).total_seconds()))
        raise AppError(429, "resend_cooldown", f"Please wait {wait} seconds before requesting another code",
                       {"retry_after": wait})
    if total >= MAX_SENDS_PER_HOUR:
        raise AppError(429, "too_many_codes", "Too many codes were requested. Try again in an hour.")


async def _deliver(row_email: str, purpose: str, code: str | None, background) -> None:
    async def run():
        if code:
            await email_service.send_code(row_email, code, purpose)
        elif purpose != "password_reset":
            await email_service.send_account_exists(row_email)

    if background is None:
        await run()
        return

    async def quietly():
        try:
            await run()
        except AppError:
            log.error("Background email failed")

    background.add_task(quietly)


def describe(row: EmailVerification) -> dict:
    now = _now()
    return {"challenge_id": row.id, "email": row.email,
            "expires_in": max(0, int((row.expires_at - now).total_seconds())),
            "resend_in": int(RESEND_COOLDOWN.total_seconds())}


async def create(db: AsyncSession, *, purpose: str, email: str, decoy: bool, background=None, **pending) -> dict:
    """Stores a challenge and emails the code. `background` is used for password reset so that
    response time does not reveal whether the account exists."""
    if not email_service.is_configured():
        raise AppError(503, "not_configured", "Email is not available yet")
    now = _now()
    await repo.purge_challenges(db, now - timedelta(days=1))
    await _check_quota(db, email, now)
    challenge_id, code = uuid.uuid4(), None if decoy else _new_code()
    row = EmailVerification(id=challenge_id, purpose=purpose, email=email, send_count=1, attempts=0,
                            code_hash=_hash(challenge_id, code) if code else None,
                            expires_at=now + CODE_TTL, last_sent_at=now, **pending)
    db.add(row)
    await db.flush()
    await _deliver(email, purpose, code, background)  # raising here rolls the row back
    result = describe(row)
    await db.commit()
    return result


async def resend(db: AsyncSession, challenge_id: uuid.UUID, background) -> dict:
    row = await repo.lock_challenge(db, challenge_id)
    if row is None or row.consumed_at is not None:
        raise AppError(400, "challenge_invalid", "This verification has ended. Please start again.")
    now = _now()
    await _check_quota(db, row.email, now)
    code = None if row.code_hash is None else _new_code()
    if code:
        row.code_hash = _hash(row.id, code)
    row.send_count += 1
    row.expires_at, row.last_sent_at = now + CODE_TTL, now
    await _deliver(row.email, row.purpose, code, background if row.purpose == "password_reset" else None)
    result = describe(row)
    await db.commit()
    return result


async def consume(db: AsyncSession, challenge_id: uuid.UUID, code: str, purposes: set[str]) -> EmailVerification:
    """Returns the locked challenge after marking it used. The caller commits."""
    row = await repo.lock_challenge(db, challenge_id)
    if row is None or row.purpose not in purposes or row.consumed_at is not None:
        raise AppError(400, "challenge_invalid", "This verification has ended. Please start again.")
    if row.attempts >= MAX_ATTEMPTS:
        raise AppError(429, "too_many_attempts", "Too many wrong codes. Please start again.")
    if row.expires_at <= _now():
        raise AppError(400, "code_expired", "That code has expired. Request a new one.")
    if row.code_hash is None or not hmac.compare_digest(row.code_hash, _hash(row.id, code)):
        row.attempts += 1
        left = MAX_ATTEMPTS - row.attempts
        await db.commit()  # the failed attempt must survive the error response
        if left <= 0:
            raise AppError(429, "too_many_attempts", "Too many wrong codes. Please start again.")
        raise AppError(400, "wrong_code", f"That code isn't right. {left} attempts left.")
    row.consumed_at = _now()
    return row
