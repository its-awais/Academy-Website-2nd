
import uuid
from datetime import date, timedelta

import httpx
import pytest
from sqlalchemy import text

from app.app import app
from app.database import session_maker
from tests.conftest import csrf


API = "/api/v1"


# Creates unique student data for each attendance test.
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


# Creates a course with a known fee.
def course_payload():
    tag = uuid.uuid4().hex[:8]
    return {
        "name": f"Attendance Course {tag}",
        "slug": f"attendance-course-{tag}",
        "duration_months": 6,
        "duration_label": "6 Months",
        "standard_fee": "15000.00",
        "admission_fee": "2000.00",
    }


# Creates a student through the API.
async def create_student(client):
    response = await client.post(
        f"{API}/students",
        headers=csrf(client),
        json=student_payload(),
    )

    assert response.status_code == 201, response.text
    return response.json()


# Creates a course through the Admin API.
async def create_course(admin):
    response = await admin.post(
        f"{API}/courses",
        headers=csrf(admin),
        json=course_payload(),
    )

    assert response.status_code == 201, response.text
    return response.json()


# Creates an enrollment for attendance testing.
async def create_enrollment(client, admin, student_id=None):
    if student_id is None:
        student = await create_student(client)
        student_id = student["id"]

    course = await create_course(admin)

    response = await client.post(
        f"{API}/enrollments",
        headers=csrf(client),
        json={
            "student_id": student_id,
            "course_id": course["id"],
        },
    )

    assert response.status_code == 201, response.text
    return response.json()


# Marks attendance for an enrollment using the API.
async def mark_attendance(
    client,
    enrollment_id,
    attendance_date=None,
    status="present",
    remarks=None,
):
    payload = {
        "enrollment_id": enrollment_id,
        "attendance_date": attendance_date or date.today().isoformat(),
        "status": status,
    }

    if remarks is not None:
        payload["remarks"] = remarks

    return await client.post(
        f"{API}/attendance",
        headers=csrf(client),
        json=payload,
    )


# Tests that an Admin can mark attendance.
async def test_admin_can_mark_attendance(admin):
    enrollment = await create_enrollment(admin, admin)

    response = await mark_attendance(
        admin,
        enrollment["id"],
        status="present",
        remarks="On time",
    )

    assert response.status_code == 201, response.text

    data = response.json()

    assert data["enrollment_id"] == enrollment["id"]
    assert data["status"] == "present"
    assert data["remarks"] == "On time"
    assert data["marked_by_id"]


# Tests that a Subadmin can mark attendance.
async def test_subadmin_can_mark_attendance(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    response = await mark_attendance(
        sub,
        enrollment["id"],
        status="present",
    )

    assert response.status_code == 201, response.text
    assert response.json()["status"] == "present"


# Tests that all supported attendance statuses can be marked.
@pytest.mark.parametrize(
    "status",
    ["present", "absent", "leave"],
)
async def test_supported_attendance_statuses(admin, status):
    enrollment = await create_enrollment(admin, admin)

    response = await mark_attendance(
        admin,
        enrollment["id"],
        status=status,
    )

    assert response.status_code == 201, response.text
    assert response.json()["status"] == status


# Tests that duplicate attendance for the same enrollment and date is rejected.
async def test_duplicate_attendance_is_rejected(admin):
    enrollment = await create_enrollment(admin, admin)
    attendance_date = date.today().isoformat()

    first = await mark_attendance(
        admin,
        enrollment["id"],
        attendance_date=attendance_date,
    )

    assert first.status_code == 201, first.text

    second = await mark_attendance(
        admin,
        enrollment["id"],
        attendance_date=attendance_date,
    )

    assert second.status_code == 409, second.text
    assert second.json()["error"]["code"] == "attendance_exists"


# Tests that the same enrollment can have attendance on different dates.
async def test_attendance_can_be_marked_on_different_dates(admin):
    enrollment = await create_enrollment(admin, admin)

    yesterday = (date.today() - timedelta(days=1)).isoformat()
    today = date.today().isoformat()

    first = await mark_attendance(
        admin,
        enrollment["id"],
        attendance_date=yesterday,
    )

    second = await mark_attendance(
        admin,
        enrollment["id"],
        attendance_date=today,
    )

    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text


# Tests that attendance cannot be marked for a cancelled enrollment.
async def test_cannot_mark_attendance_for_cancelled_enrollment(admin):
    enrollment = await create_enrollment(admin, admin)

    cancel_response = await admin.patch(
        f"{API}/enrollments/{enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "cancelled"},
    )

    assert cancel_response.status_code == 200, cancel_response.text

    response = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "cancelled_enrollment"


# Tests that invalid attendance statuses are rejected.
async def test_invalid_attendance_status_is_rejected(admin):
    enrollment = await create_enrollment(admin, admin)

    response = await mark_attendance(
        admin,
        enrollment["id"],
        status="late",
    )

    assert response.status_code == 422, response.text


# Tests that attendance cannot be marked for a nonexistent enrollment.
async def test_cannot_mark_attendance_for_missing_enrollment(admin):
    response = await mark_attendance(
        admin,
        str(uuid.uuid4()),
    )

    assert response.status_code == 404, response.text


# Tests that Admin and Subadmin can retrieve an attendance record.
async def test_attendance_can_be_retrieved_by_id(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    attendance_id = created.json()["id"]

    admin_response = await admin.get(
        f"{API}/attendance/{attendance_id}"
    )

    sub_response = await sub.get(
        f"{API}/attendance/{attendance_id}"
    )

    assert admin_response.status_code == 200, admin_response.text
    assert sub_response.status_code == 200, sub_response.text

    assert admin_response.json()["id"] == attendance_id
    assert sub_response.json()["id"] == attendance_id


# Tests that retrieving a nonexistent attendance record returns 404.
async def test_get_missing_attendance_returns_404(admin):
    response = await admin.get(
        f"{API}/attendance/{uuid.uuid4()}"
    )

    assert response.status_code == 404, response.text


# Tests that an Admin can list attendance records.
async def test_admin_can_list_attendance(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    response = await admin.get(f"{API}/attendance")

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] >= 1
    assert any(
        item["id"] == created.json()["id"]
        for item in data["items"]
    )


# Tests that a Subadmin can list attendance records.
async def test_subadmin_can_list_attendance(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    response = await sub.get(f"{API}/attendance")

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] >= 1
    assert any(
        item["id"] == created.json()["id"]
        for item in data["items"]
    )


# Tests that attendance listing can filter by status.
async def test_attendance_list_filters_by_status(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
        status="absent",
    )

    assert created.status_code == 201, created.text

    response = await admin.get(
        f"{API}/attendance",
        params={"status": "absent"},
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert any(
        item["id"] == created.json()["id"]
        and item["status"] == "absent"
        for item in data["items"]
    )


# Tests that attendance listing can filter by date.
async def test_attendance_list_filters_by_date(admin):
    enrollment = await create_enrollment(admin, admin)
    attendance_date = date.today().isoformat()

    created = await mark_attendance(
        admin,
        enrollment["id"],
        attendance_date=attendance_date,
    )

    assert created.status_code == 201, created.text

    response = await admin.get(
        f"{API}/attendance",
        params={"attendance_date": attendance_date},
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] >= 1
    assert all(
        item["attendance_date"] == attendance_date
        for item in data["items"]
    )


# Tests that attendance listing can filter by student.
async def test_attendance_list_filters_by_student(admin):
    student = await create_student(admin)

    enrollment = await create_enrollment(
        admin,
        admin,
        student_id=student["id"],
    )

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    response = await admin.get(
        f"{API}/attendance",
        params={"student_id": student["id"]},
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert any(
        item["id"] == created.json()["id"]
        for item in data["items"]
    )


# Tests that attendance listing can filter by course.
async def test_attendance_list_filters_by_course(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    response = await admin.get(
        f"{API}/attendance",
        params={"course_id": enrollment["course_id"]},
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert any(
        item["id"] == created.json()["id"]
        for item in data["items"]
    )


# Tests that attendance listing supports pagination.
async def test_attendance_list_pagination(admin):
    enrollment = await create_enrollment(admin, admin)

    for days_ago in range(3):
        attendance_date = (
            date.today() - timedelta(days=days_ago)
        ).isoformat()

        response = await mark_attendance(
            admin,
            enrollment["id"],
            attendance_date=attendance_date,
        )

        assert response.status_code == 201, response.text

    response = await admin.get(
        f"{API}/attendance",
        params={
            "page": 1,
            "page_size": 2,
        },
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] >= 3
    assert len(data["items"]) == 2
    assert data["page"] == 1
    assert data["page_size"] == 2


# Tests that an unauthenticated visitor cannot list attendance.
async def test_unauthenticated_cannot_list_attendance():
    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
    ) as visitor:
        response = await visitor.get(
            f"{API}/attendance"
        )

    assert response.status_code == 401, response.text


# Tests that an unauthenticated visitor cannot mark attendance.
async def test_unauthenticated_cannot_mark_attendance():
    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
    ) as visitor:
        response = await visitor.post(
            f"{API}/attendance",
            json={
                "enrollment_id": str(uuid.uuid4()),
                "attendance_date": date.today().isoformat(),
                "status": "present",
            },
        )

    assert response.status_code == 403, response.text


# Tests that an Admin can correct an attendance record.
async def test_admin_can_correct_attendance(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
        status="present",
        remarks="Original remark",
    )

    assert created.status_code == 201, created.text

    attendance_id = created.json()["id"]

    response = await admin.patch(
        f"{API}/attendance/{attendance_id}",
        headers=csrf(admin),
        json={
            "status": "absent",
            "remarks": "Corrected attendance",
        },
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["id"] == attendance_id
    assert data["status"] == "absent"
    assert data["remarks"] == "Corrected attendance"


# Tests that a Subadmin cannot correct an attendance record.
async def test_subadmin_cannot_correct_attendance(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
        status="present",
    )

    assert created.status_code == 201, created.text

    attendance_id = created.json()["id"]

    response = await sub.patch(
        f"{API}/attendance/{attendance_id}",
        headers=csrf(sub),
        json={"status": "absent"},
    )

    assert response.status_code == 403, response.text

    check = await admin.get(
        f"{API}/attendance/{attendance_id}"
    )

    assert check.status_code == 200, check.text
    assert check.json()["status"] == "present"


# Tests that an Admin's attendance correction is recorded in the audit log.
async def test_attendance_correction_is_audited(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
        status="present",
    )

    assert created.status_code == 201, created.text

    attendance_id = created.json()["id"]

    response = await admin.patch(
        f"{API}/attendance/{attendance_id}",
        headers=csrf(admin),
        json={"status": "absent"},
    )

    assert response.status_code == 200, response.text

    async with session_maker() as db:
        audit = (
            await db.execute(
                text(
                    """
                    SELECT action, old_values, new_values
                    FROM audit_logs
                    WHERE entity_id = :id
                      AND action = 'attendance.corrected'
                    """
                ),
                {"id": attendance_id},
            )
        ).mappings().one_or_none()

    assert audit is not None
    assert audit["old_values"]["status"] == "present"
    assert audit["new_values"]["status"] == "absent"


# Tests that attendance creation is recorded in the audit log.
async def test_attendance_creation_is_audited(admin):
    enrollment = await create_enrollment(admin, admin)

    response = await mark_attendance(
        admin,
        enrollment["id"],
        status="present",
    )

    assert response.status_code == 201, response.text

    attendance_id = response.json()["id"]

    async with session_maker() as db:
        actions = (
            await db.execute(
                text(
                    """
                    SELECT action
                    FROM audit_logs
                    WHERE entity_id = :id
                    """
                ),
                {"id": attendance_id},
            )
        ).scalars().all()

    assert "attendance.created" in actions


# Tests that an empty attendance correction is rejected.
async def test_empty_attendance_correction_is_rejected(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    response = await admin.patch(
        f"{API}/attendance/{created.json()['id']}",
        headers=csrf(admin),
        json={},
    )

    assert response.status_code == 422, response.text


# Tests that a correction cannot set the attendance status to null.
async def test_attendance_correction_rejects_null_status(admin):
    enrollment = await create_enrollment(admin, admin)

    created = await mark_attendance(
        admin,
        enrollment["id"],
    )

    assert created.status_code == 201, created.text

    response = await admin.patch(
        f"{API}/attendance/{created.json()['id']}",
        headers=csrf(admin),
        json={"status": None},
    )

    assert response.status_code == 422, response.text
