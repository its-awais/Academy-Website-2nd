
import uuid

from tests.conftest import csrf

API = "/api/v1"


# Creates a student payload with unique details for each test.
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


# Creates a course payload with configured course and admission fees.
def course_payload():
    tag = uuid.uuid4().hex[:8]
    return {
        "name": f"Enrollment Course {tag}",
        "slug": f"enrollment-course-{tag}",
        "duration_months": 6,
        "duration_label": "6 Months",
        "standard_fee": "15000.00",
        "admission_fee": "2000.00",
    }


# Creates a student through the API and returns its response data.
async def create_student(client):
    response = await client.post(
        f"{API}/students",
        headers=csrf(client),
        json=student_payload(),
    )
    assert response.status_code == 201, response.text
    return response.json()


# Creates a course through the Admin API and returns its response data.
async def create_course(admin):
    response = await admin.post(
        f"{API}/courses",
        headers=csrf(admin),
        json=course_payload(),
    )
    assert response.status_code == 201, response.text
    return response.json()

# Tests that an Admin can enroll a student with a fixed discount.
async def test_admin_can_enroll_student_with_discount(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
            "discount_amount": "2000.00",
        },
    )

    assert response.status_code == 201, response.text

    data = response.json()

    assert data["student_id"] == student["id"]
    assert data["course_id"] == course["id"]
    assert data["course_fee"] == "15000.00"
    assert data["admission_fee"] == "2000.00"
    assert data["discount_amount"] == "2000.00"
    assert data["total_fee"] == "15000.00"
    assert data["status"] == "active"


# Tests that a Subadmin can enroll a student and apply a discount.
async def test_subadmin_can_enroll_student_with_discount(subadmin, admin):
    sub, _, _ = subadmin
    student = await create_student(sub)
    course = await create_course(admin)

    response = await sub.post(
        f"{API}/enrollments",
        headers=csrf(sub),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
            "discount_amount": "1000.00",
        },
    )

    assert response.status_code == 201, response.text

    data = response.json()

    assert data["discount_amount"] == "1000.00"
    assert data["total_fee"] == "16000.00"


# Tests that a negative discount is rejected by schema validation.
async def test_negative_discount_is_rejected(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
            "discount_amount": "-500.00",
        },
    )

    assert response.status_code == 422


# Tests that a discount greater than the combined fees is rejected.
async def test_discount_cannot_exceed_total_fees(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
            "discount_amount": "17001.00",
        },
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_discount"
    

# Tests that a student cannot enroll in the same course twice.
async def test_duplicate_enrollment_is_rejected(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    # First enrollment should succeed.
    first_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert first_response.status_code == 201, first_response.text

    # Second enrollment for the same student and course should fail.
    second_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert second_response.status_code == 409
    assert second_response.json()["error"]["code"] == "already_enrolled"

# Tests that an inactive student cannot be enrolled in a course.
async def test_cannot_enroll_inactive_student(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    response = await admin.post(
        f"{API}/students/{student['id']}/deactivate",
        headers=csrf(admin),
    )
    assert response.status_code == 200

    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_student"


# Tests that an inactive course cannot be used for a new enrollment.
async def test_cannot_enroll_in_inactive_course(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    response = await admin.patch(
        f"{API}/courses/{course['id']}/status?is_active=false",
        headers=csrf(admin),
    )
    assert response.status_code == 200

    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_course"

# Tests that a student can enroll again after the previous enrollment is cancelled.
async def test_student_can_reenroll_after_cancellation(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    # Create the first enrollment.
    first_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )
    assert first_response.status_code == 201, first_response.text

    enrollment_id = first_response.json()["id"]

    # Cancel the first enrollment.
    cancel_response = await admin.patch(
        f"{API}/enrollments/{enrollment_id}/status",
        headers=csrf(admin),
        json={"status": "cancelled"},
    )
    assert cancel_response.status_code == 200, cancel_response.text
    assert cancel_response.json()["status"] == "cancelled"

    # Enroll the same student in the same course again.
    second_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert second_response.status_code == 201, second_response.text
    assert second_response.json()["status"] == "active"
    assert second_response.json()["id"] != enrollment_id

# Tests that changing course fees does not change an existing enrollment's fees.
async def test_enrollment_preserves_fee_snapshot(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    # Enroll using the original course fees.
    enrollment_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )
    assert enrollment_response.status_code == 201, enrollment_response.text

    enrollment_id = enrollment_response.json()["id"]

    # Increase the course fees after enrollment.
    update_response = await admin.patch(
        f"{API}/courses/{course['id']}/fees",
        headers=csrf(admin),
        json={
            "standard_fee": "20000.00",
            "admission_fee": "3000.00",
        },
    )
    assert update_response.status_code == 200, update_response.text

    # Retrieve the original enrollment again.
    response = await admin.get(
        f"{API}/enrollments/{enrollment_id}"
    )
    assert response.status_code == 200, response.text

    data = response.json()

    # Existing enrollment must retain its original fee values.
    assert data["course_fee"] == "15000.00"
    assert data["admission_fee"] == "2000.00"
    assert data["total_fee"] == "17000.00"

# Tests that enrollment is rejected when the course has no standard fee.
# Its means an Admin creates a course but doesn't set its standard course fee.
async def test_cannot_enroll_course_without_standard_fee(admin):
    student = await create_student(admin)

    tag = uuid.uuid4().hex[:8]
    response = await admin.post(
        f"{API}/courses",
        headers=csrf(admin),
        json={
            "name": f"No Fee Course {tag}",
            "slug": f"no-fee-course-{tag}",
            "duration_label": "3 Months",
            "admission_fee": "1000.00",
        },
    )

    assert response.status_code == 201, response.text
    course = response.json()

    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "missing_course_fee"

# Tests that an invalid enrollment status is rejected.
async def test_invalid_enrollment_status_is_rejected(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    create_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )

    assert create_response.status_code == 201, create_response.text
    enrollment_id = create_response.json()["id"]

    response = await admin.patch(
        f"{API}/enrollments/{enrollment_id}/status",
        headers=csrf(admin),
        json={"status": "pending"},
    )

    assert response.status_code == 422

# Tests that an old cancelled enrollment cannot be reactivated when another active enrollment exists.
async def test_cannot_reactivate_duplicate_enrollment(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    # Create the first enrollment.
    first_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )
    assert first_response.status_code == 201, first_response.text
    first_id = first_response.json()["id"]

    # Cancel the first enrollment.
    response = await admin.patch(
        f"{API}/enrollments/{first_id}/status",
        headers=csrf(admin),
        json={"status": "cancelled"},
    )
    assert response.status_code == 200

    # Create a second enrollment.
    second_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )
    assert second_response.status_code == 201, second_response.text

    # Try to reactivate the first enrollment.
    response = await admin.patch(
        f"{API}/enrollments/{first_id}/status",
        headers=csrf(admin),
        json={"status": "active"},
    )

    assert response.status_code == 409
    assert response.json()["error"]["code"] == "already_enrolled"

# Tests that enrollment listing supports search and status filters.
async def test_enrollment_list_and_filters(admin):
    student = await create_student(admin)
    course = await create_course(admin)

    create_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )
    assert create_response.status_code == 201, create_response.text
    enrollment_id = create_response.json()["id"]

    # Search by student name.
    response = await admin.get(
        f"{API}/enrollments",
        params={"q": student["full_name"]},
    )

    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1

    # Filter by active status.
    response = await admin.get(
        f"{API}/enrollments",
        params={"status": "active"},
    )

    assert response.status_code == 200
    assert any(
        item["id"] == enrollment_id
        for item in response.json()["items"]
    )

    # Filter by student ID.
    response = await admin.get(
        f"{API}/enrollments",
        params={"student_id": student["id"]},
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1

# Tests that a Subadmin can view enrollment records.
async def test_subadmin_can_view_enrollments(admin, subadmin):
    sub, _, _ = subadmin
    student = await create_student(admin)
    course = await create_course(admin)

    create_response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student["id"],
            "course_id": course["id"],
        },
    )
    assert create_response.status_code == 201, create_response.text
    enrollment_id = create_response.json()["id"]

    response = await sub.get(f"{API}/enrollments/{enrollment_id}")

    assert response.status_code == 200, response.text
    assert response.json()["id"] == enrollment_id

    response = await sub.get(f"{API}/enrollments")

    assert response.status_code == 200, response.text

# Tests that unauthenticated users cannot access enrollment records.
async def test_unauthenticated_cannot_view_enrollments(client):
    response = await client.get(f"{API}/enrollments")

    assert response.status_code == 401
