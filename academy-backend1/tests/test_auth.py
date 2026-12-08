import uuid
import httpx
from app.app import app
from tests.conftest import ADMIN_EMAIL, ADMIN_PASSWORD, SUB_PASSWORD, csrf, login, make_subadmin

API = "/api/v1"


async def test_login_success_sets_httponly_cookies_and_returns_permissions(client):
    r = await login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    assert r.status_code == 200
    body = r.json()
    assert body["user"]["role"] == "admin" and "users:manage" in body["permissions"]
    set_cookie = r.headers.get_list("set-cookie")
    assert any(c.startswith("access_token=") and "HttpOnly" in c for c in set_cookie)
    assert any(c.startswith("refresh_token=") and "HttpOnly" in c for c in set_cookie)
    assert "password_hash" not in r.text and "$argon2" not in r.text


async def test_wrong_password_and_unknown_email_look_identical(client):
    a = await login(client, ADMIN_EMAIL, "WrongPassword123")
    b = await login(client, "nobody@example.com", "WrongPassword123")
    assert a.status_code == b.status_code == 401
    assert a.json()["error"]["code"] == b.json()["error"]["code"] == "invalid_credentials"


async def test_account_locks_after_repeated_failures(client, admin):
    _, email = await make_subadmin(admin)
    fresh = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
    for _ in range(3):
        assert (await login(fresh, email, "WrongPassword123")).status_code == 401
    locked = await login(fresh, email, SUB_PASSWORD)  # even the right password is refused now
    assert locked.status_code == 429 and locked.json()["error"]["code"] == "account_locked"
    await fresh.aclose()


async def test_no_public_signup_and_no_teacher_or_student_login(client):
    for path in ("/auth/signUp", "/auth/signup", "/auth/register", "/auth/verify-email/x",
                 "/auth/teacher/login", "/auth/student/login", "/student-portal", "/teacher-portal"):
        r = await client.post(API + path, json={"email": "a@b.co", "password": "x"})
        assert r.status_code in (404, 405), path


async def test_unauthenticated_requests_are_rejected(client):
    assert (await client.get(f"{API}/auth/me")).status_code == 401
    assert (await client.get(f"{API}/users")).status_code == 401
    assert (await client.post(f"{API}/users", json={})).status_code in (401, 403)


async def test_csrf_token_required_for_state_changes(admin):
    r = await admin.post(f"{API}/users", json={"full_name": "X Y", "email": "x@example.com", "temporary_password": SUB_PASSWORD})
    assert r.status_code == 403 and r.json()["error"]["code"] == "csrf_failed"


async def test_foreign_origin_is_rejected(admin):
    h = {**csrf(admin), "Origin": "https://evil.example"}
    r = await admin.post(f"{API}/users", headers=h, json={"full_name": "X Y", "email": "y@example.com", "temporary_password": SUB_PASSWORD})
    assert r.status_code == 403 and r.json()["error"]["code"] == "origin_not_allowed"


async def test_refresh_rotates_and_reuse_kills_all_sessions(client):
    await login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    old_refresh = client.cookies.get("refresh_token", path="/api/v1/auth")
    r1 = await client.post(f"{API}/auth/refresh", headers=csrf(client))
    assert r1.status_code == 200
    new_refresh = client.cookies.get("refresh_token", path="/api/v1/auth")
    assert new_refresh and new_refresh != old_refresh
    # replaying the OLD token is treated as theft
    thief = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
    thief.cookies.set("refresh_token", old_refresh, path="/api/v1/auth")
    thief.cookies.set("csrf_token", "abc")
    assert (await thief.post(f"{API}/auth/refresh", headers={"X-CSRF-Token": "abc"})).status_code == 401
    # ...and the legitimate (newer) token no longer works either
    assert (await client.post(f"{API}/auth/refresh", headers=csrf(client))).status_code == 401
    await thief.aclose()


async def test_logout_revokes_refresh_token(client):
    await login(client, ADMIN_EMAIL, ADMIN_PASSWORD)
    token = client.cookies.get("refresh_token", path="/api/v1/auth")
    assert (await client.post(f"{API}/auth/logout", headers=csrf(client))).status_code == 200
    again = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
    again.cookies.set("refresh_token", token, path="/api/v1/auth")
    again.cookies.set("csrf_token", "abc")
    assert (await again.post(f"{API}/auth/refresh", headers={"X-CSRF-Token": "abc"})).status_code == 401
    await again.aclose()


async def test_temporary_password_must_be_changed_before_anything_else(admin):
    _, email = await make_subadmin(admin)
    sub = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
    await login(sub, email, SUB_PASSWORD)
    assert (await sub.get(f"{API}/auth/me")).json()["user"]["must_change_password"] is True
    blocked = await sub.get(f"{API}/users")
    assert blocked.status_code == 403 and blocked.json()["error"]["code"] == "password_change_required"
    await sub.aclose()


async def test_weak_password_rejected_on_account_creation(admin):
    r = await admin.post(f"{API}/users", headers=csrf(admin),
                         json={"full_name": "Weak User", "email": f"w-{uuid.uuid4().hex[:6]}@example.com", "temporary_password": "short1"})
    assert r.status_code == 422 and r.json()["error"]["code"] == "validation_error"


async def test_admin_must_use_the_admin_portal(client):
    r = await login(client, ADMIN_EMAIL, ADMIN_PASSWORD, portal="staff")
    assert r.status_code == 403 and r.json()["error"]["code"] == "portal_access_denied"
    assert (await client.get(f"{API}/auth/me")).status_code == 401  # no session was created


async def test_subadmin_cannot_use_the_admin_portal(admin):
    _, email = await make_subadmin(admin)
    other = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
    r = await login(other, email, SUB_PASSWORD, portal="admin")
    assert r.status_code == 403 and r.json()["error"]["code"] == "portal_access_denied"
    assert (await login(other, email, SUB_PASSWORD, portal="staff")).status_code == 200
    await other.aclose()


async def test_portal_is_required_and_validated(client):
    base = {"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD}
    assert (await client.post(f"{API}/auth/login", json=base)).status_code == 422
    assert (await client.post(f"{API}/auth/login", json={**base, "portal": "teacher"})).status_code == 422


async def test_wrong_password_is_still_a_generic_error_on_either_portal(client):
    r = await login(client, ADMIN_EMAIL, "WrongPassword123", portal="staff")
    assert r.status_code == 401 and r.json()["error"]["code"] == "invalid_credentials"  # does not reveal the role


async def test_login_from_a_foreign_origin_is_rejected(client):
    r = await client.post(f"{API}/auth/login", headers={"Origin": "https://evil.example"},
                          json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD, "portal": "admin"})
    assert r.status_code == 403 and r.json()["error"]["code"] == "origin_not_allowed"
