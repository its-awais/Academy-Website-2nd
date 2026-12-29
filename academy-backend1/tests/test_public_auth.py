"""Public accounts. Resend, Turnstile and the OAuth providers are replaced at the network boundary only;
the database, sessions, CSRF checks and code verification are real."""
import re
import uuid
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
from sqlalchemy import select, update

from app.app import app
from app.core.errors import AppError
from app.database import session_maker
from app.models import EmailVerification, PublicUser, Student
from app.services import email_service, social_auth_service as social, turnstile_service
from config import setting
from tests.conftest import csrf

API = "/api/v1"
PA = API + "/public-auth"
PASSWORD = "VisitorPass123"


@pytest.fixture(autouse=True)
def outbox(monkeypatch):
    sent: list[tuple[str, str]] = []

    async def send(to, subject, text):
        sent.append((to, text))

    async def captcha(token, action, ip):
        if token != "ok":
            raise AppError(400, "captcha_failed", "failed")

    monkeypatch.setattr(email_service, "send", send)
    monkeypatch.setattr(email_service, "is_configured", lambda: True)
    monkeypatch.setattr(turnstile_service, "verify", captcha)
    return sent


def new_client():
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


def address():
    return f"v-{uuid.uuid4().hex[:10]}@example.com"


def pcsrf(client):
    return {"X-CSRF-Token": client.cookies.get("public_csrf_token") or ""}


def code_in(outbox):
    return re.search(r"\b\d{6}\b", outbox[-1][1]).group()


def wrong(code):
    return "000000" if code != "000000" else "111111"


async def age(email, **shift):
    """Move a challenge back in time instead of sleeping."""
    async with session_maker() as db:
        rows = (await db.execute(select(EmailVerification).where(EmailVerification.email == email))).scalars().all()
        for row in rows:
            for field, delta in shift.items():
                setattr(row, field, getattr(row, field) - delta)
        await db.commit()


async def signup(client, email, password=PASSWORD):
    return await client.post(f"{PA}/signup", json={"full_name": "Visitor One", "email": email,
                                                   "password": password, "turnstile_token": "ok"})


async def verify(client, challenge, code):
    return await client.post(f"{PA}/verify-email", json={"challenge_id": challenge, "code": code})


async def register(client, outbox, email=None):
    email = email or address()
    challenge = (await signup(client, email)).json()["challenge_id"]
    r = await verify(client, challenge, code_in(outbox))
    assert r.status_code == 200, r.text
    return email, r


async def login(client, email, password=PASSWORD, token="ok"):
    return await client.post(f"{PA}/login", json={"email": email, "password": password, "turnstile_token": token})


async def account_exists(email):
    async with session_maker() as db:
        return (await db.execute(select(PublicUser).where(PublicUser.email == email))).scalar_one_or_none() is not None


async def test_account_and_session_exist_only_after_the_code(client, outbox):
    email = address()
    r = await signup(client, email)
    assert r.status_code == 200 and code_in(outbox) not in r.text
    assert not await account_exists(email)
    assert "public_access_token" not in client.cookies
    assert (await client.get(f"{API}/account/me")).status_code == 401
    ok = await verify(client, r.json()["challenge_id"], code_in(outbox))
    assert ok.status_code == 200 and ok.json()["email"] == email
    assert "role" not in ok.json() and "password" not in ok.text.replace("has_password", "")
    assert (await client.get(f"{API}/account/me")).status_code == 200
    again = await verify(client, r.json()["challenge_id"], code_in(outbox))
    assert again.json()["error"]["code"] == "challenge_invalid"  # single use


async def test_wrong_codes_are_limited_even_for_the_right_code_afterwards(client, outbox):
    challenge = (await signup(client, address())).json()["challenge_id"]
    code = code_in(outbox)
    for _ in range(4):
        assert (await verify(client, challenge, wrong(code))).json()["error"]["code"] == "wrong_code"
    assert (await verify(client, challenge, wrong(code))).status_code == 429
    assert (await verify(client, challenge, code)).json()["error"]["code"] == "too_many_attempts"


async def test_expired_code_is_refused_and_resend_replaces_it(client, outbox):
    email = address()
    challenge = (await signup(client, email)).json()["challenge_id"]
    old = code_in(outbox)
    await age(email, expires_at=timedelta(minutes=11))
    assert (await verify(client, challenge, old)).json()["error"]["code"] == "code_expired"
    early = await client.post(f"{PA}/resend-code", json={"challenge_id": challenge})
    assert early.status_code == 429 and early.json()["error"]["code"] == "resend_cooldown"
    await age(email, last_sent_at=timedelta(seconds=61))
    assert (await client.post(f"{PA}/resend-code", json={"challenge_id": challenge})).status_code == 200
    new = code_in(outbox)
    if new != old:
        assert (await verify(client, challenge, old)).status_code == 400
    assert (await verify(client, challenge, new)).status_code == 200


async def test_hourly_send_limit_per_address(client, outbox):
    email = address()
    for _ in range(5):
        assert (await signup(client, email)).status_code == 200
        await age(email, last_sent_at=timedelta(seconds=61))
    r = await signup(client, email)
    assert r.status_code == 429 and r.json()["error"]["code"] == "too_many_codes"
    assert len(outbox) == 5


async def test_signup_for_an_existing_address_reveals_nothing_and_changes_nothing(client, outbox):
    email, _ = await register(client, outbox)
    await age(email, last_sent_at=timedelta(seconds=61))
    async with new_client() as other:
        r = await signup(other, email, "AttackerPass999")
        assert r.status_code == 200
        assert "already exists" in outbox[-1][1] and not re.search(r"\b\d{6}\b", outbox[-1][1])
        assert (await verify(other, r.json()["challenge_id"], "123456")).json()["error"]["code"] == "wrong_code"
        assert (await login(other, email, "AttackerPass999")).status_code == 401
        assert (await login(other, email)).status_code == 200


async def test_captcha_is_required(client, outbox):
    email, _ = await register(client, outbox)
    r = await login(client, email, token="bad")
    assert r.status_code == 400 and r.json()["error"]["code"] == "captcha_failed"
    r = await client.post(f"{PA}/signup", json={"full_name": "A B", "email": address(), "password": PASSWORD,
                                                "turnstile_token": "bad"})
    assert r.status_code == 400


async def test_weak_password_and_foreign_origin_are_rejected(client, outbox):
    assert (await signup(client, address(), "short1")).status_code == 422
    r = await client.post(f"{PA}/login", headers={"Origin": "https://evil.example"},
                          json={"email": address(), "password": PASSWORD, "turnstile_token": "ok"})
    assert r.status_code == 403 and not outbox


async def test_login_lockout_looks_like_a_wrong_password(client, outbox):
    email, _ = await register(client, outbox)
    unknown = (await login(client, address())).json()["error"]
    for _ in range(3):  # LOGIN_MAX_ATTEMPTS=3 in tests
        assert (await login(client, email, "WrongPass1234")).status_code == 401
    locked = (await login(client, email)).json()["error"]
    assert (locked["code"], locked["message"]) == (unknown["code"], unknown["message"])


async def test_public_session_has_no_staff_access_and_vice_versa(client, outbox, admin):
    async with new_client() as visitor:
        await register(visitor, outbox)
        for path in ("/users", "/students", "/payments", "/enrollments", "/settings/academy", "/auth/me"):
            assert (await visitor.get(API + path)).status_code == 401, path
        # even copied into the staff cookie, a public token is the wrong type
        forged = {"Cookie": f"access_token={visitor.cookies.get('public_access_token')}"}
        async with new_client() as raw:
            assert (await raw.get(f"{API}/users", headers=forged)).status_code == 401
    assert (await admin.get(f"{API}/account/me")).status_code == 401
    staff = admin.cookies.get("access_token")
    async with new_client() as raw:
        r = await raw.get(f"{API}/account/me", headers={"Cookie": f"public_access_token={staff}"})
        assert r.status_code == 401


async def test_matching_email_does_not_expose_a_student_record(client, outbox, admin):
    email = address()
    created = await admin.post(f"{API}/students", headers=csrf(admin), json={
        "full_name": "Real Student", "guardian_name": "Guardian", "phone": "03001234567", "email": email, "cnic": f"{uuid.uuid4().int % 10**5:05d}-1234567-1"})
    assert created.status_code == 201, created.text
    async with new_client() as visitor:
        _, r = await register(visitor, outbox, email)
        assert "Real Student" not in r.text
        assert (await visitor.get(f"{API}/account/enrollments")).json() == []
    async with session_maker() as db:
        assert (await db.execute(select(Student).where(Student.email == email))).scalar_one().full_name == "Real Student"


async def test_csrf_refresh_rotation_and_logout(client, outbox):
    await register(client, outbox)
    assert (await client.patch(f"{API}/account/profile", json={"full_name": "New Name"})).status_code == 403
    ok = await client.patch(f"{API}/account/profile", headers=pcsrf(client), json={"full_name": "New Name"})
    assert ok.json()["full_name"] == "New Name"
    old = client.cookies.get("public_refresh_token")
    assert (await client.post(f"{PA}/refresh", headers=pcsrf(client))).status_code == 200
    async with new_client() as thief:
        headers = {"Cookie": f"public_refresh_token={old}; public_csrf_token=x", "X-CSRF-Token": "x"}
        assert (await thief.post(f"{PA}/refresh", headers=headers)).status_code == 401
    assert (await client.post(f"{PA}/refresh", headers=pcsrf(client))).status_code == 401  # reuse ended all
    assert (await client.post(f"{PA}/logout", headers=pcsrf(client))).status_code == 200
    assert (await client.get(f"{API}/account/me")).status_code == 401


async def test_password_reset(client, outbox):
    email, _ = await register(client, outbox)
    await age(email, last_sent_at=timedelta(seconds=61))
    old_csrf = pcsrf(client)
    old_refresh = client.cookies.get("public_refresh_token")
    r = await client.post(f"{PA}/forgot-password", json={"email": email, "turnstile_token": "ok"})
    done = await client.post(f"{PA}/reset-password", json={
        "challenge_id": r.json()["challenge_id"], "code": code_in(outbox), "password": "BrandNewPass456"})
    assert done.status_code == 200, done.text
    async with new_client() as other:
        headers = {"Cookie": f"public_refresh_token={old_refresh}; public_csrf_token={old_csrf['X-CSRF-Token']}", **old_csrf}
        assert (await other.post(f"{PA}/refresh", headers=headers)).status_code == 401
        assert (await login(other, email)).status_code == 401
        assert (await login(other, email, "BrandNewPass456")).status_code == 200
    before = len(outbox)
    unknown = await client.post(f"{PA}/forgot-password", json={"email": address(), "turnstile_token": "ok"})
    assert unknown.status_code == 200 and len(outbox) == before


async def test_unconfigured_services_are_reported_and_never_bypassed(client, monkeypatch):
    monkeypatch.undo()  # real services, no credentials
    for name in ("TURNSTILE_SECRET_KEY", "RESEND_API_KEY", "GOOGLE_CLIENT_ID", "FACEBOOK_APP_ID"):
        monkeypatch.setattr(setting, name, "")
    assert not any((await client.get(f"{PA}/config")).json().values())
    assert (await signup(client, address())).status_code == 503
    assert (await login(client, address())).status_code == 503
    assert (await client.post(f"{PA}/social/google/start", json={})).status_code == 503


# ---------- social sign-in ----------

@pytest.fixture
def provider(monkeypatch):
    for name in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"):
        monkeypatch.setattr(setting, name, "test-value")
    person = {"user_id": uuid.uuid4().hex, "email": address(), "email_verified": True}

    async def fetch(name, code, flow):
        return social.Profile(name, person["user_id"], "Social Person", person["email"],
                              person["email_verified"] and name == "google")

    monkeypatch.setattr(social, "fetch_profile", fetch)
    return person


async def oauth(client, name="google", next_path=None, state=None):
    start = await client.post(f"{PA}/social/{name}/start", json={"next": next_path})
    real = parse_qs(urlparse(start.json()["authorization_url"]).query)["state"][0]
    return await client.get(f"{PA}/social/{name}/callback", params={"code": "c", "state": state or real})


async def test_google_creates_then_signs_in_the_same_account(client, provider):
    r = await oauth(client, next_path="/account/enrollments")
    assert r.headers["location"] == "http://localhost:5173/account/enrollments"
    first = (await client.get(f"{API}/account/me")).json()
    assert first["providers"] == ["google"] and first["has_password"] is False
    async with new_client() as again:
        await oauth(again)
        assert (await again.get(f"{API}/account/me")).json()["id"] == first["id"]


async def test_state_mismatch_and_open_redirects_are_blocked(client, provider):
    r = await oauth(client, state="forged")
    assert "error=session_expired" in r.headers["location"] and "public_access_token" not in client.cookies
    for bad in ("//evil.example", "https://evil.example", "/app/users", "/\\evil.example"):
        assert social.safe_next(bad) == "/account", bad


async def test_social_login_never_links_by_email(client, outbox, provider):
    email, _ = await register(client, outbox)
    provider["email"] = email
    async with new_client() as other:
        r = await oauth(other)
        assert "error=account_exists" in r.headers["location"] and "public_access_token" not in other.cookies
    # linking is possible only from inside the account
    start = await client.post(f"{API}/public-auth/social/google/link", headers=pcsrf(client))
    state = parse_qs(urlparse(start.json()["authorization_url"]).query)["state"][0]
    r = await client.get(f"{PA}/social/google/callback", params={"code": "c", "state": state})
    assert "linked=google" in r.headers["location"]
    assert (await client.get(f"{API}/account/me")).json()["providers"] == ["google"]


async def test_facebook_email_must_be_verified_by_code(client, outbox, provider):
    r = await oauth(client, "facebook")
    assert "/verify-email?social=1" in r.headers["location"]
    assert not await account_exists(provider["email"]) and "public_access_token" not in client.cookies
    assert (await client.get(f"{PA}/social/pending")).json()["email"] == provider["email"]
    sent = await client.post(f"{PA}/social/email", json={"email": provider["email"]})
    ok = await verify(client, sent.json()["challenge_id"], code_in(outbox))
    assert ok.status_code == 200 and ok.json()["providers"] == ["facebook"]
