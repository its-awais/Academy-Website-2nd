
from app.models import Course
from tests.conftest import csrf

# Tests that an Admin can create a course with its admission and standard fees.
async def test_admin_can_create_course(admin):
    response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "Python Programming",
            "slug": "python-programming",
            "duration_months": 6,
            "duration_label": "6 Months",
            "description": "Python programming course",
            "standard_fee": "15000.00",
            "admission_fee": "2000.00",
            "is_active": True,
            "sort_order": 1,
        },
    )

    assert response.status_code == 201, response.text

    data = response.json()

    assert data["name"] == "Python Programming"
    assert data["slug"] == "python-programming"
    assert data["standard_fee"] == "15000.00"
    assert data["admission_fee"] == "2000.00"
    assert data["is_active"] is True

# Tests that a Subadmin can view courses and their fees.
async def test_subadmin_can_view_courses_and_fees(subadmin, admin):
    sub_client, _, _ = subadmin

    create_response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "Web Development",
            "slug": "web-development",
            "duration_months": 6,
            "duration_label": "6 Months",
            "standard_fee": "12000.00",
            "admission_fee": "1500.00",
        },
    )
    assert create_response.status_code == 201, create_response.text

    response = await sub_client.get("/api/v1/courses?page=1&page_size=100")

    assert response.status_code == 200, response.text

    courses = response.json()["items"]
    print("SUBADMIN COURSE RESPONSE:", response.json())
    course = next(
        item for item in courses
        if item["slug"] == "web-development"
    )

    assert course["standard_fee"] == "12000.00"
    assert course["admission_fee"] == "1500.00"
# Tests that a Subadmin cannot create a course.
async def test_subadmin_cannot_create_course(subadmin):
    sub_client, _, _ = subadmin

    response = await sub_client.post(
        "/api/v1/courses",
        headers=csrf(sub_client),
        json={
            "name": "Java Programming",
            "slug": "java-programming",
            "duration_months": 6,
            "duration_label": "6 Months",
        },
    )

    assert response.status_code == 403


# Tests that a Subadmin cannot update course details.
async def test_subadmin_cannot_update_course(subadmin, admin):
    sub_client, _, _ = subadmin

    create_response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "React Development",
            "slug": "react-development",
            "duration_months": 4,
            "duration_label": "4 Months",
        },
    )

    assert create_response.status_code == 201
    course_id = create_response.json()["id"]

    response = await sub_client.patch(
        f"/api/v1/courses/{course_id}",
        headers=csrf(sub_client),
        json={"name": "Advanced React"},
    )

    assert response.status_code == 403
# Tests that a Subadmin cannot change course fees.
async def test_subadmin_cannot_update_course_fees(subadmin, admin):
    sub_client, _, _ = subadmin

    create_response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "Database Management",
            "slug": "database-management",
            "duration_label": "3 Months",
            "standard_fee": "10000.00",
            "admission_fee": "1000.00",
        },
    )

    assert create_response.status_code == 201
    course_id = create_response.json()["id"]

    response = await sub_client.patch(
        f"/api/v1/courses/{course_id}/fees",
        headers=csrf(sub_client),
        json={
            "standard_fee": "12000.00",
            "admission_fee": "1500.00",
        },
    )

    assert response.status_code == 403


# Tests that an Admin can update course fees.
async def test_admin_can_update_course_fees(admin):
    create_response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "Graphic Design",
            "slug": "graphic-design",
            "duration_label": "4 Months",
            "standard_fee": "10000.00",
            "admission_fee": "1000.00",
        },
    )

    assert create_response.status_code == 201
    course_id = create_response.json()["id"]

    response = await admin.patch(
        f"/api/v1/courses/{course_id}/fees",
        headers=csrf(admin),
        json={
            "standard_fee": "15000.00",
            "admission_fee": "2000.00",
        },
    )

    assert response.status_code == 200, response.text
    data = response.json()
    assert data["standard_fee"] == "15000.00"
    assert data["admission_fee"] == "2000.00"
# Tests that an Admin can deactivate and reactivate a course.
async def test_admin_can_change_course_status(admin):
    create_response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "Digital Marketing",
            "slug": "digital-marketing",
            "duration_label": "3 Months",
        },
    )

    assert create_response.status_code == 201
    course_id = create_response.json()["id"]

    deactivate_response = await admin.patch(
        f"/api/v1/courses/{course_id}/status?is_active=false",
        headers=csrf(admin),
    )

    assert deactivate_response.status_code == 200
    assert deactivate_response.json()["is_active"] is False

    activate_response = await admin.patch(
        f"/api/v1/courses/{course_id}/status?is_active=true",
        headers=csrf(admin),
    )

    assert activate_response.status_code == 200
    assert activate_response.json()["is_active"] is True


# Tests that a Subadmin cannot change course status.
async def test_subadmin_cannot_change_course_status(subadmin, admin):
    sub_client, _, _ = subadmin

    create_response = await admin.post(
        "/api/v1/courses",
        headers=csrf(admin),
        json={
            "name": "Cyber Security",
            "slug": "cyber-security",
            "duration_label": "6 Months",
        },
    )

    assert create_response.status_code == 201
    course_id = create_response.json()["id"]

    response = await sub_client.patch(
        f"/api/v1/courses/{course_id}/status?is_active=false",
        headers=csrf(sub_client),
    )

    assert response.status_code == 403