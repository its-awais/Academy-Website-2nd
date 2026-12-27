import uuid
import pytest
from sqlalchemy import text
from app.database import session_maker
from app.models import Course
from tests.conftest import csrf

API = "/api/v1"


@pytest.fixture
async def courses():
    tag = uuid.uuid4().hex[:6]
    async with session_maker() as db:
        db.add_all([
            Course(name=f"Visible {tag}", slug=f"visible-{tag}", duration_label="2 months", duration_months=2, description="Learn things", standard_fee=20000),
            Course(name=f"Hidden {tag}", slug=f"hidden-{tag}", duration_label="1 month", duration_months=1, description="Retired", is_active=False),
        ])
        await db.commit()
    return tag


async def test_visitors_can_list_active_courses_without_logging_in(client, courses):
    r = await client.get(f"{API}/public/courses")
    assert r.status_code == 200
    slugs = [c["slug"] for c in r.json()]
    assert f"visible-{courses}" in slugs and f"hidden-{courses}" not in slugs  # deactivated courses are hidden


async def test_public_course_data_never_includes_fees_or_internal_ids(client, courses):
    body = (await client.get(f"{API}/public/courses/visible-{courses}")).json()
    assert set(body) == {"slug", "name", "duration_label", "duration_months", "description"}
    assert "20000" not in (await client.get(f"{API}/public/courses")).text


async def test_course_detail_404_for_missing_or_inactive(client, courses):
    assert (await client.get(f"{API}/public/courses/hidden-{courses}")).status_code == 404
    r = await client.get(f"{API}/public/courses/nope")
    assert r.status_code == 404 and r.json()["error"]["code"] == "not_found"


async def test_course_search(client, courses):
    found = await client.get(f"{API}/public/courses", params={"q": f"visible {courses}"})
    assert [c["slug"] for c in found.json()] == [f"visible-{courses}"]
    assert (await client.get(f"{API}/public/courses", params={"q": "%"})).json() == []  # wildcard is escaped


# Ensures private endpoints never expose data to unauthenticated visitors.
async def test_public_endpoints_expose_no_private_data(client):
    for path in ("/students", "/users", "/public/students", "/public/payments"):
        assert (await client.get(API + path)).status_code in (401, 404)

    # Payments currently supports POST, but not GET on its root endpoint.
    assert (await client.get(f"{API}/payments")).status_code == 401  # we change the 405 to 401 c


async def test_academy_info_has_defaults_for_visitors(client):
    body = (await client.get(f"{API}/public/academy-info")).json()
    assert body["academy_name"] and set(body) == {"academy_name", "tagline", "about_text", "address", "phone", "email", "opening_hours"}


async def test_only_admin_can_read_or_change_settings(admin, subadmin):
    sub, _, _ = subadmin
    assert (await sub.get(f"{API}/settings/academy")).status_code == 403
    assert (await sub.patch(f"{API}/settings/academy", headers=csrf(sub), json={"phone": "1"})).status_code == 403
    assert (await admin.get(f"{API}/settings/academy")).status_code == 200


async def test_unauthenticated_cannot_change_settings():
    import httpx
    from app.app import app
    async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as c:
        assert (await c.patch(f"{API}/settings/academy", json={"phone": "1"})).status_code in (401, 403)


async def test_admin_update_is_saved_shown_publicly_and_audited(admin, client):
    name = f"Bright Academy {uuid.uuid4().hex[:4]}"
    r = await admin.patch(f"{API}/settings/academy", headers=csrf(admin), json={"academy_name": name, "phone": " 0300-1234567 "})
    assert r.status_code == 200 and r.json()["academy_name"] == name and r.json()["phone"] == "0300-1234567"
    assert (await client.get(f"{API}/public/academy-info")).json()["academy_name"] == name
    async with session_maker() as db:
        rows = (await db.execute(text("select new_values from audit_logs where action='settings.updated' order by id desc limit 1"))).scalars().all()
    assert rows and rows[0]["academy_name"] == name


async def test_settings_validation(admin):
    r = await admin.patch(f"{API}/settings/academy", headers=csrf(admin), json={"academy_name": ""})
    assert r.status_code == 422
    assert (await admin.patch(f"{API}/settings/academy", json={"phone": "1"})).status_code == 403  # no CSRF token
