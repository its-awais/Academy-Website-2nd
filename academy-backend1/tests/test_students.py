
import uuid

from sqlalchemy import text

from app.database import session_maker
from tests.conftest import csrf

API = "/api/v1"


def student_payload():
    tag = uuid.uuid4().hex[:8]
    return {
        "full_name": f"Test Student {tag}",
        "guardian_name": f"Test Guardian {tag}",
        "phone": f"0300{tag[:7]}",
        "email": f"student-{tag}@example.com",
        "gender": "male",
        "cnic": f"{int(tag, 16):013d}",
    }


async def test_admin_can_create_student_and_audit(admin):
    data = student_payload()

    r = await admin.post(
        f"{API}/students",
        headers=csrf(admin),
        json=data,
    )

    assert r.status_code == 201, r.text

    student = r.json()
    assert student["full_name"] == data["full_name"]
    assert student["is_active"] is True

    async with session_maker() as db:
        actions = (
            await db.execute(
                text(
                    "SELECT action FROM audit_logs "
                    "WHERE entity_id = :id"
                ),
                {"id": student["id"]},
            )
        ).scalars().all()

    assert "student.created" in actions


async def test_subadmin_can_manage_students(subadmin):
    sub, _, _ = subadmin
    data = student_payload()

    # Create
    r = await sub.post(
        f"{API}/students",
        headers=csrf(sub),
        json=data,
    )

    assert r.status_code == 201, r.text
    student = r.json()

    # View details
    r = await sub.get(f"{API}/students/{student['id']}")
    assert r.status_code == 200

    # Search
    r = await sub.get(
        f"{API}/students",
        params={"q": data["full_name"]},
    )

    assert r.status_code == 200
    assert r.json()["total"] == 1

    # Update
    r = await sub.patch(
        f"{API}/students/{student['id']}",
        headers=csrf(sub),
        json={"full_name": "Updated Student"},
    )

    assert r.status_code == 200
    assert r.json()["full_name"] == "Updated Student"


async def test_student_search_and_pagination(admin):
    tag = uuid.uuid4().hex[:8]

    for i in range(3):
        data = student_payload()
        data["full_name"] = f"Search {tag} Student {i}"

        r = await admin.post(
            f"{API}/students",
            headers=csrf(admin),
            json=data,
        )
        assert r.status_code == 201, r.text

    r = await admin.get(
        f"{API}/students",
        params={"q": tag, "page": 1, "page_size": 2},
    )

    assert r.status_code == 200
    assert r.json()["total"] == 3
    assert len(r.json()["items"]) == 2

    r = await admin.get(
        f"{API}/students",
        params={"q": tag, "page": 2, "page_size": 2},
    )

    assert len(r.json()["items"]) == 1

    r = await admin.get(
        f"{API}/students",
        params={"page_size": 1000},
    )

    assert r.status_code == 422


async def test_only_admin_can_deactivate_students(admin, subadmin):
    sub, _, _ = subadmin

    r = await admin.post(
        f"{API}/students",
        headers=csrf(admin),
        json=student_payload(),
    )

    assert r.status_code == 201, r.text
    student_id = r.json()["id"]

    # Subadmin cannot deactivate
    r = await sub.post(
        f"{API}/students/{student_id}/deactivate",
        headers=csrf(sub),
    )

    assert r.status_code == 403

    # Admin can deactivate
    r = await admin.post(
        f"{API}/students/{student_id}/deactivate",
        headers=csrf(admin),
    )

    assert r.status_code == 200
    assert r.json()["is_active"] is False

    # Admin can reactivate
    r = await admin.post(
        f"{API}/students/{student_id}/reactivate",
        headers=csrf(admin),
    )

    assert r.status_code == 200
    assert r.json()["is_active"] is True


async def test_student_validation(admin):
    r = await admin.post(
        f"{API}/students",
        headers=csrf(admin),
        json={
            "full_name": "Test Student",
        },
    )

    assert r.status_code == 422


async def test_unauthenticated_cannot_view_students(client):
    r = await client.get(f"{API}/students")
    assert r.status_code == 401
