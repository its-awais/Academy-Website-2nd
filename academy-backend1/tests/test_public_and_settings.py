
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
            Course(
                name=f"Visible {tag}",
                slug=f"visible-{tag}",
                duration_label="2 months",
                duration_months=2,
                description="Learn things",
                standard_fee=20000,
            ),
            Course(
                name=f"Hidden {tag}",
                slug=f"hidden-{tag}",
                duration_label="1 month",
                duration_months=1,
                description="Retired",
                is_active=False,
            ),
        ])
        await db.commit()

    return tag


async def test_visitors_can_list_active_courses_without_logging_in(
    client, courses
):
    r = await client.get(f"{API}/public/courses")

    assert r.status_code == 200

    slugs = [c["slug"] for c in r.json()]

    assert f"visible-{courses}" in slugs
    assert f"hidden-{courses}" not in slugs


async def test_public_course_data_never_includes_fees_or_internal_ids(
    client, courses
):
    body = (
        await client.get(
            f"{API}/public/courses/visible-{courses}"
        )
    ).json()

    assert set(body) == {
        "slug",
        "name",
        "duration_label",
        "duration_months",
        "description",
    }

    assert "20000" not in (
        await client.get(f"{API}/public/courses")
    ).text


async def test_course_detail_404_for_missing_or_inactive(
    client, courses
):
    assert (
        await client.get(
            f"{API}/public/courses/hidden-{courses}"
        )
    ).status_code == 404

    r = await client.get(f"{API}/public/courses/nope")

    assert r.status_code == 404
    assert r.json()["error"]["code"] == "not_found"


async def test_course_search(client, courses):
    found = await client.get(
        f"{API}/public/courses",
        params={"q": f"visible {courses}"},
    )

    assert [c["slug"] for c in found.json()] == [
        f"visible-{courses}"
    ]

    # Wildcard characters are escaped.
    assert (
        await client.get(
            f"{API}/public/courses",
            params={"q": "%"},
        )
    ).json() == []


async def test_public_endpoints_expose_no_private_data(client):
    for path in (
        "/students",
        "/users",
        "/public/students",
        "/public/payments",
    ):
        assert (
            await client.get(API + path)
        ).status_code in (401, 404)

    # Payments root does not support GET, but authentication
    # should be checked before exposing endpoint availability.
    assert (
        await client.get(f"{API}/payments")
    ).status_code == 401


async def test_academy_info_has_defaults_for_visitors(client):
    body = (
        await client.get(f"{API}/public/academy-info")
    ).json()

    assert body["academy_name"]

    assert set(body) == {
        "academy_name",
        "tagline",
        "about_text",
        "address",
        "phone",
        "email",
        "opening_hours",
    }


async def test_admin_and_subadmin_can_read_settings_but_only_admin_can_change(
    admin, subadmin
):
    sub, _, _ = subadmin

    # Both Admin and Subadmin can read academy information.
    admin_read = await admin.get(f"{API}/settings/academy")
    subadmin_read = await sub.get(f"{API}/settings/academy")

    assert admin_read.status_code == 200
    assert subadmin_read.status_code == 200

    # Admin can update academy information.
    admin_update = await admin.patch(
        f"{API}/settings/academy",
        headers=csrf(admin),
        json={"academy_name": "Updated Academy"},
    )

    assert admin_update.status_code == 200

    # Subadmin cannot update academy information.
    subadmin_update = await sub.patch(
        f"{API}/settings/academy",
        headers=csrf(sub),
        json={"academy_name": "Unauthorized Update"},
    )

    assert subadmin_update.status_code == 403


async def test_unauthenticated_cannot_change_settings():
    import httpx

    from app.app import app

    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app),
        base_url="http://test",
    ) as c:
        response = await c.patch(
            f"{API}/settings/academy",
            json={"phone": "1"},
        )

        assert response.status_code in (401, 403)


async def test_admin_update_is_saved_shown_publicly_and_audited(
    admin, client
):
    name = f"Bright Academy {uuid.uuid4().hex[:4]}"

    r = await admin.patch(
        f"{API}/settings/academy",
        headers=csrf(admin),
        json={
            "academy_name": name,
            "phone": " 0300-1234567 ",
        },
    )

    assert r.status_code == 200
    assert r.json()["academy_name"] == name
    assert r.json()["phone"] == "0300-1234567"

    public_response = await client.get(
        f"{API}/public/academy-info"
    )

    assert public_response.json()["academy_name"] == name

    async with session_maker() as db:
        rows = (
            await db.execute(
                text(
                    """
                    select new_values
                    from audit_logs
                    where action = 'settings.updated'
                    order by id desc
                    limit 1
                    """
                )
            )
        ).scalars().all()

    assert rows
    assert rows[0]["academy_name"] == name


async def test_settings_validation(admin):
    # Invalid academy name should fail validation.
    r = await admin.patch(
        f"{API}/settings/academy",
        headers=csrf(admin),
        json={"academy_name": ""},
    )

    assert r.status_code == 422

    # Missing CSRF token should be rejected.
    r = await admin.patch(
        f"{API}/settings/academy",
        json={"phone": "1"},
    )

    assert r.status_code == 403
