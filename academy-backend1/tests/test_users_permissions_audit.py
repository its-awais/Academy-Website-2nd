import uuid
import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError
from app.core.permissions import Permission, has_permission
from app.database import session_maker
from app.models import Role
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD, csrf, login, make_subadmin

API = "/api/v1"


async def audit_actions(entity_id: str) -> list[str]:
    async with session_maker() as db:
        rows = await db.execute(text("select action from audit_logs where entity_id=:i order by id"), {"i": entity_id})
        return [r[0] for r in rows]


async def test_admin_creates_subadmin_and_it_is_audited(admin):
    user, _ = await make_subadmin(admin)
    assert user["role"] == "subadmin" and user["must_change_password"] is True
    assert "user.created" in await audit_actions(user["id"])


async def test_client_cannot_choose_role_admin(admin):
    r = await admin.post(f"{API}/users", headers=csrf(admin), json={
        "full_name": "Sneaky", "email": f"s-{uuid.uuid4().hex[:6]}@example.com",
        "temporary_password": "SomePass12345", "role": "admin"})
    assert r.status_code == 201 and r.json()["role"] == "subadmin"


async def test_second_admin_is_impossible_at_database_level():
    async with session_maker() as db:
        with pytest.raises(Exception) as e:
            await db.execute(text("insert into users (id, full_name, email, password_hash, role) "
                                  "values (gen_random_uuid(),'Two','two@example.com','x','admin')"))
            await db.commit()
        assert "uq_single_admin" in str(e.value)


async def test_subadmin_cannot_manage_users(subadmin):
    sub, user, _ = subadmin
    assert (await sub.get(f"{API}/users")).status_code == 403
    r = await sub.post(f"{API}/users", headers=csrf(sub), json={"full_name": "No Way", "email": "no@example.com", "temporary_password": "SomePass12345"})
    assert r.status_code == 403 and r.json()["error"]["code"] == "forbidden"
    assert (await sub.post(f"{API}/users/{user['id']}/deactivate", headers=csrf(sub))).status_code == 403


async def test_permission_matrix_matches_the_business_rules():
    sub = {p for p in Permission if has_permission(Role.subadmin, p)}
    for forbidden in (Permission.COURSE_FEES_MANAGE, Permission.DISCOUNTS_MANAGE, Permission.PAYMENTS_CORRECT,
                      Permission.ATTENDANCE_CORRECT, Permission.USERS_MANAGE, Permission.SETTINGS_MANAGE):
        assert forbidden not in sub
    for allowed in (Permission.PAYMENTS_CREATE, Permission.PAYMENTS_VIEW, Permission.ATTENDANCE_MARK,
                    Permission.STUDENTS_CREATE, Permission.ENROLLMENTS_MANAGE, Permission.EXAMS_MANAGE):
        assert allowed in sub
    assert all(has_permission(Role.admin, p) for p in Permission)


async def test_deactivation_blocks_login_and_kills_existing_session(admin, subadmin):
    sub, user, email = subadmin
    assert (await sub.get(f"{API}/auth/me")).status_code == 200
    r = await admin.post(f"{API}/users/{user['id']}/deactivate", headers=csrf(admin))
    assert r.status_code == 200 and r.json()["is_active"] is False
    assert (await sub.get(f"{API}/auth/me")).status_code == 401  # immediate effect
    assert (await sub.post(f"{API}/auth/refresh", headers=csrf(sub))).status_code == 401
    fresh = await login(sub, email, "NewSubPass12345")
    assert fresh.status_code == 403 and fresh.json()["error"]["code"] == "account_deactivated"
    assert (await admin.post(f"{API}/users/{user['id']}/reactivate", headers=csrf(admin))).json()["is_active"] is True
    assert {"user.deactivated", "user.reactivated"} <= set(await audit_actions(user["id"]))


async def test_admin_account_cannot_be_deactivated(admin):
    me = (await admin.get(f"{API}/auth/me")).json()["user"]
    r = await admin.post(f"{API}/users/{me['id']}/deactivate", headers=csrf(admin))
    assert r.status_code == 400


async def test_list_users_pagination_and_search(admin):
    for _ in range(3):
        await make_subadmin(admin)
    r = await admin.get(f"{API}/users", params={"page": 1, "page_size": 2})
    body = r.json()
    assert r.status_code == 200 and len(body["items"]) == 2 and body["total"] >= 4 and body["page_size"] == 2
    assert (await admin.get(f"{API}/users", params={"page_size": 1000})).status_code == 422
    found = await admin.get(f"{API}/users", params={"q": ADMIN_EMAIL})
    assert [u["email"] for u in found.json()["items"]] == [ADMIN_EMAIL]
    assert "password_hash" not in found.text and "$argon2" not in found.text


async def test_audit_log_cannot_be_updated_deleted_or_truncated():
    async with session_maker() as db:
        for sql in ("update audit_logs set action='tampered'", "delete from audit_logs", "truncate audit_logs"):
            with pytest.raises(DBAPIError) as e:
                await db.execute(text(sql))
            assert "append-only" in str(e.value)
            await db.rollback()
        assert (await db.execute(text("select count(*) from audit_logs"))).scalar_one() > 0


async def test_password_reset_by_admin_forces_change_and_ends_sessions(admin, subadmin):
    sub, user, email = subadmin
    r = await admin.post(f"{API}/users/{user['id']}/reset-password", headers=csrf(admin), json={"temporary_password": "ResetPass12345"})
    assert r.status_code == 200 and r.json()["must_change_password"] is True
    assert (await sub.post(f"{API}/auth/refresh", headers=csrf(sub))).status_code == 401
    assert "user.password_reset" in await audit_actions(user["id"])


async def test_errors_use_one_consistent_shape(client):
    r = await client.get(f"{API}/auth/me")
    err = r.json()["error"]
    assert set(err) == {"code", "message", "details", "request_id"} and err["request_id"]
    assert r.headers["x-request-id"] == err["request_id"]


async def test_health_and_openapi_available(client):
    assert (await client.get("/health")).json() == {"status": "ok"}
    paths = (await client.get("/openapi.json")).json()["paths"]
    assert "/api/v1/auth/login" in paths and "/api/v1/users" in paths
