"""Tests run against a REAL PostgreSQL database (TEST_DATABASE_URL) built by Alembic,
so constraints and the audit-log triggers are exercised for real.
WARNING: the public schema of TEST_DATABASE_URL is dropped at the start of the run."""
import asyncio
import os
import uuid

import pytest

_TEST_URL = os.environ.get("TEST_DATABASE_URL")
if not _TEST_URL:
    pytest.skip("Set TEST_DATABASE_URL to a throwaway PostgreSQL database to run tests", allow_module_level=True)

os.environ["DATABASE_URL"] = _TEST_URL
os.environ["ENVIRONMENT"] = "test"
os.environ.setdefault("SECRET_KEY", "test-secret-key-test-secret-key-1234567890")
os.environ["CORS_ORIGINS"] = '["http://localhost:5173"]'
os.environ["LOGIN_MAX_ATTEMPTS"] = "3"

import httpx  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.app import app  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.database import engine, session_maker  # noqa: E402
from app.models import Role, User  # noqa: E402

ADMIN_EMAIL, ADMIN_PASSWORD = "admin@example.com", "AdminPass12345"
SUB_PASSWORD = "SubadminPass123"


async def _reset_schema():
    async with engine.begin() as conn:
        await conn.execute(text("DROP SCHEMA public CASCADE"))
        await conn.execute(text("CREATE SCHEMA public"))


@pytest.fixture(scope="session", autouse=True)
def _database():
    asyncio.run(_reset_schema())
    command.upgrade(Config("alembic.ini"), "head")
    async def _admin():
        async with session_maker() as db:
            db.add(User(full_name="Main Admin", email=ADMIN_EMAIL, role=Role.admin,
                        password_hash=hash_password(ADMIN_PASSWORD)))
            await db.commit()
    asyncio.run(_admin())


@pytest.fixture
async def client():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


async def login(client, email, password, portal=None):
    """portal defaults to the page the account would really use (Admin -> admin, everyone else -> staff)."""
    portal = portal or ("admin" if email == ADMIN_EMAIL else "staff")
    return await client.post("/api/v1/auth/login", json={"email": email, "password": password, "portal": portal})


def csrf(client) -> dict:
    return {"X-CSRF-Token": client.cookies.get("csrf_token") or ""}


@pytest.fixture
async def admin(client):
    r = await login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert r.status_code == 200, r.text
    return client


async def make_subadmin(admin_client, must_change=False):
    email = f"sub-{uuid.uuid4().hex[:8]}@example.com"
    r = await admin_client.post("/api/v1/users", headers=csrf(admin_client),
                                json={"full_name": "Sub Admin", "email": email, "temporary_password": SUB_PASSWORD})
    assert r.status_code == 201, r.text
    return r.json(), email


@pytest.fixture
async def subadmin(client, admin):
    """Returns (logged-in subadmin client, user json, email). Subadmin changes the temporary password first."""
    user, email = await make_subadmin(admin)
    transport = httpx.ASGITransport(app=app)
    sub = httpx.AsyncClient(transport=transport, base_url="http://test")
    assert (await login(sub, email, SUB_PASSWORD)).status_code == 200
    r = await sub.post("/api/v1/auth/change-password", headers=csrf(sub),
                       json={"current_password": SUB_PASSWORD, "new_password": "NewSubPass12345"})
    assert r.status_code == 200, r.text
    yield sub, user, email
    await sub.aclose()
