
import uuid

from tests.conftest import csrf


API = "/api/v1"


# Creates a student through the API.
async def create_student(client):
    tag = uuid.uuid4().hex[:8]

    response = await client.post(
        f"{API}/students",
        headers=csrf(client),
        json={
            "full_name": f"Roster Student {tag}",
            "guardian_name": f"Guardian {tag}",
            "cnic": f"11111{int(tag, 16):08d}"[-13:],
            "phone": f"0300{tag[:7]}",
            "email": f"roster-{tag}@example.com",
            "gender": "male",
        },
    )

    assert response.status_code == 201, response.text
    return response.json()


# Creates a course through the Admin API.
async def create_course(admin):
    tag = uuid.uuid4().hex[:8]

    response = await admin.post(
        f"{API}/courses",
        headers=csrf(admin),
        json={
            "name": f"Roster Course {tag}",
            "slug": f"roster-course-{tag}",
            "duration_months": 6,
            "duration_label": "6 Months",
            "standard_fee": "15000.00",
            "admission_fee": "2000.00",
        },
    )

    assert response.status_code == 201, response.text
    return response.json()


# Creates an enrollment for a student in a course.
async def create_enrollment(admin, student_id, course_id):
    response = await admin.post(
        f"{API}/enrollments",
        headers=csrf(admin),
        json={
            "student_id": student_id,
            "course_id": course_id,
        },
    )

    assert response.status_code == 201, response.text
    return response.json()


# Tests that a course without enrollments returns an empty roster.
async def test_course_students_empty(admin):
    course = await create_course(admin)

    response = await admin.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["items"] == []
    assert data["total"] == 0


# Tests that requesting students for a nonexistent course returns 404.
async def test_course_students_course_not_found(admin):
    course_id = "00000000-0000-0000-0000-000000000000"

    response = await admin.get(
        f"{API}/courses/{course_id}/students"
    )

    assert response.status_code == 404, response.text


# Tests that the roster returns student details and payment information.
async def test_course_students_returns_roster_details(admin):
    course = await create_course(admin)
    student = await create_student(admin)

    enrollment = await create_enrollment(
        admin,
        student["id"],
        course["id"],
    )

    response = await admin.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] == 1
    assert len(data["items"]) == 1

    item = data["items"][0]

    assert item["student_id"] == student["id"]
    assert item["student_name"] == student["full_name"]
    assert item["phone"] == student["phone"]
    assert item["enrollment_id"] == enrollment["id"]
    assert item["status"] == "active"

    assert item["total_fee"] == "17000.00"
    assert item["amount_paid"] == "0.00"
    assert item["balance"] == "17000.00"
    assert item["payment_status"] == "unpaid"


# Tests that only active enrollments appear in the default roster.
async def test_course_students_default_filter_returns_active_only(admin):
    course = await create_course(admin)

    active_student = await create_student(admin)
    completed_student = await create_student(admin)
    cancelled_student = await create_student(admin)

    active_enrollment = await create_enrollment(
        admin, active_student["id"], course["id"]
    )
    completed_enrollment = await create_enrollment(
        admin, completed_student["id"], course["id"]
    )
    cancelled_enrollment = await create_enrollment(
        admin, cancelled_student["id"], course["id"]
    )

    # Change the second enrollment to completed.
    response = await admin.patch(
        f"{API}/enrollments/{completed_enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "completed"},
    )
    assert response.status_code == 200, response.text

    # Change the third enrollment to cancelled.
    response = await admin.patch(
        f"{API}/enrollments/{cancelled_enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "cancelled"},
    )
    assert response.status_code == 200, response.text

    response = await admin.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["enrollment_id"] == active_enrollment["id"]


# Tests that the roster supports completed and cancelled status filters.
async def test_course_students_status_filters(admin):
    course = await create_course(admin)

    completed_student = await create_student(admin)
    cancelled_student = await create_student(admin)

    completed_enrollment = await create_enrollment(
        admin, completed_student["id"], course["id"]
    )
    cancelled_enrollment = await create_enrollment(
        admin, cancelled_student["id"], course["id"]
    )

    response = await admin.patch(
        f"{API}/enrollments/{completed_enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "completed"},
    )
    assert response.status_code == 200, response.text

    response = await admin.patch(
        f"{API}/enrollments/{cancelled_enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "cancelled"},
    )
    assert response.status_code == 200, response.text

    # Filter completed enrollments.
    response = await admin.get(
        f"{API}/courses/{course['id']}/students",
        params={"status": "completed"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["enrollment_id"] == completed_enrollment["id"]

    # Filter cancelled enrollments.
    response = await admin.get(
        f"{API}/courses/{course['id']}/students",
        params={"status": "cancelled"},
    )

    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["enrollment_id"] == cancelled_enrollment["id"]


# Tests that roster search finds students by their name.
async def test_course_students_search(admin):
    course = await create_course(admin)
    student = await create_student(admin)

    await create_enrollment(admin, student["id"], course["id"])

    response = await admin.get(
        f"{API}/courses/{course['id']}/students",
        params={"q": student["full_name"]},
    )

    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["student_id"] == student["id"]


# Tests that a course roster does not include students from another course.
async def test_course_students_only_returns_selected_course(admin):
    first_course = await create_course(admin)
    second_course = await create_course(admin)

    first_student = await create_student(admin)
    second_student = await create_student(admin)

    first_enrollment = await create_enrollment(
        admin, first_student["id"], first_course["id"]
    )
    await create_enrollment(
        admin, second_student["id"], second_course["id"]
    )

    response = await admin.get(
        f"{API}/courses/{first_course['id']}/students"
    )

    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["enrollment_id"] == first_enrollment["id"]


# Tests that the course list includes the active student count.
async def test_course_list_includes_active_student_count(admin):
    course = await create_course(admin)

    active_student = await create_student(admin)
    completed_student = await create_student(admin)

    await create_enrollment(admin, active_student["id"], course["id"])
    completed_enrollment = await create_enrollment(
        admin, completed_student["id"], course["id"]
    )

    response = await admin.patch(
        f"{API}/enrollments/{completed_enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "completed"},
    )
    assert response.status_code == 200, response.text

    response = await admin.get(
        f"{API}/courses",
        params={"page": 1, "page_size": 100},
    )

    assert response.status_code == 200, response.text

    course_data = next(
        item for item in response.json()["items"]
        if item["id"] == course["id"]
    )

    assert course_data["active_student_count"] == 1


# Tests that a Subadmin can view a course roster.
async def test_subadmin_can_view_course_students(admin, subadmin):
    sub, _, _ = subadmin

    course = await create_course(admin)
    student = await create_student(admin)

    await create_enrollment(admin, student["id"], course["id"])

    response = await sub.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text
    assert response.json()["total"] == 1


# Tests that unauthenticated users cannot view a course roster.
async def test_unauthenticated_cannot_view_course_students(client):
    response = await client.get(
        f"{API}/courses/00000000-0000-0000-0000-000000000000/students"
    )

    assert response.status_code == 401, response.text
# Tests that a student without payments appears as unpaid in the course roster.
async def test_course_roster_shows_unpaid_status(admin):
    course = await create_course(admin)
    student = await create_student(admin)

    enrollment = await create_enrollment(
        admin,
        student["id"],
        course["id"],
    )

    response = await admin.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text

    data = response.json()
    roster_student = next(
        item for item in data["items"]
        if item["enrollment_id"] == enrollment["id"]
    )

    assert roster_student["total_fee"] == "17000.00"
    assert roster_student["amount_paid"] == "0.00"
    assert roster_student["balance"] == "17000.00"
    assert roster_student["payment_status"] == "unpaid"


# Tests that a partial payment appears correctly in the course roster.
async def test_course_roster_shows_partially_paid_status(admin):
    course = await create_course(admin)
    student = await create_student(admin)

    enrollment = await create_enrollment(
        admin,
        student["id"],
        course["id"],
    )

    payment = await admin.post(
        f"{API}/payments",
        headers=csrf(admin),
        json={
            "enrollment_id": enrollment["id"],
            "amount": "5000.00",
            "payment_method": "cash",
        },
    )

    assert payment.status_code == 201, payment.text

    response = await admin.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text

    data = response.json()
    roster_student = next(
        item for item in data["items"]
        if item["enrollment_id"] == enrollment["id"]
    )

    assert roster_student["total_fee"] == "17000.00"
    assert roster_student["amount_paid"] == "5000.00"
    assert roster_student["balance"] == "12000.00"
    assert roster_student["payment_status"] == "partially_paid"


# Tests that a fully paid student appears as paid in the course roster.
async def test_course_roster_shows_paid_status(admin):
    course = await create_course(admin)
    student = await create_student(admin)

    enrollment = await create_enrollment(
        admin,
        student["id"],
        course["id"],
    )

    payment = await admin.post(
        f"{API}/payments",
        headers=csrf(admin),
        json={
            "enrollment_id": enrollment["id"],
            "amount": "17000.00",
            "payment_method": "cash",
        },
    )

    assert payment.status_code == 201, payment.text

    response = await admin.get(
        f"{API}/courses/{course['id']}/students"
    )

    assert response.status_code == 200, response.text

    data = response.json()
    roster_student = next(
        item for item in data["items"]
        if item["enrollment_id"] == enrollment["id"]
    )

    assert roster_student["total_fee"] == "17000.00"
    assert roster_student["amount_paid"] == "17000.00"
    assert roster_student["balance"] == "0.00"
    assert roster_student["payment_status"] == "paid"