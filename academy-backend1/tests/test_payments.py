
import uuid
from decimal import Decimal
import pytest
from sqlalchemy import text

from app.database import session_maker
from tests.conftest import csrf


API = "/api/v1"


# Creates unique student data for each payment test.
# Creates unique student data for each payment test.
def student_payload():
    tag = str(uuid.uuid4().int % 10**13).zfill(13)

    return {
        "full_name": f"Payment Student {tag}",
        "guardian_name": f"Guardian {tag}",
        "phone": f"0300{tag[:7]}",
        "email": f"payment-{tag}@example.com",
        "gender": "male",
        "cnic": tag,
    }


# Creates a course with known fees for payment calculations.
def course_payload():
    tag = uuid.uuid4().hex[:8]
    return {
        "name": f"Payment Course {tag}",
        "slug": f"payment-course-{tag}",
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


# Creates an enrollment with a total fee of Rs. 17,000.
# Creates an enrollment with a total fee of Rs. 17,000.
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


# Records a payment with the supplied amount and payment method.
# Records a payment with optional method and payment date.
async def record_payment(
    client,
    enrollment_id,
    amount,
    method="cash",
    payment_method=None,
    payment_date=None,
):
    payload = {
        "enrollment_id": enrollment_id,
        "amount": amount,
        "payment_method": payment_method or method,
    }

    if payment_date is not None:
        payload["payment_date"] = payment_date

    return await client.post(
        f"{API}/payments",
        headers=csrf(client),
        json=payload,
    )


# Tests that an Admin can record a partial payment.
async def test_admin_can_record_partial_payment(admin):
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        admin, enrollment["id"], "5000.00"
    )

    assert response.status_code == 201, response.text

    data = response.json()
    assert data["enrollment_id"] == enrollment["id"]
    assert data["amount"] == "5000.00"
    assert data["payment_method"] == "cash"
    assert data["receipt_number"]
    assert data["recorded_by_id"]


# Tests that all supported payment methods can be recorded.
@pytest.mark.parametrize(
    "method",
    ["cash", "bank_transfer", "online_payment"],
)
async def test_supported_payment_methods(admin, method):
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        admin, enrollment["id"], "1000.00", method
    )

    assert response.status_code == 201, response.text
    assert response.json()["payment_method"] == method


# Tests that payment summary correctly calculates partial payments.
async def test_partial_payment_summary_and_history(admin):
    enrollment = await create_enrollment(admin, admin)

    first = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert first.status_code == 201, first.text

    second = await record_payment(
        admin, enrollment["id"], "3000.00", "bank_transfer"
    )
    assert second.status_code == 201, second.text

    summary = await admin.get(
        f"{API}/payments/enrollments/{enrollment['id']}/summary"
    )

    assert summary.status_code == 200, summary.text

    data = summary.json()
    assert data["total_fee"] == "17000.00"
    assert data["amount_paid"] == "8000.00"
    assert data["balance"] == "9000.00"
    assert data["payment_status"] == "partially_paid"

    history = await admin.get(
        f"{API}/payments/enrollments/{enrollment['id']}/history"
    )

    assert history.status_code == 200, history.text
    assert len(history.json()) == 2


# Tests that receiving the remaining balance marks the enrollment as paid.
async def test_full_payment_changes_status_to_paid(admin):
    enrollment = await create_enrollment(admin, admin)

    first = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert first.status_code == 201, first.text

    second = await record_payment(
        admin, enrollment["id"], "12000.00", "online_payment"
    )
    assert second.status_code == 201, second.text

    summary = await admin.get(
        f"{API}/payments/enrollments/{enrollment['id']}/summary"
    )

    assert summary.status_code == 200, summary.text

    data = summary.json()
    assert data["amount_paid"] == "17000.00"
    assert data["balance"] == "0.00"
    assert data["payment_status"] == "paid"


# Tests that an amount greater than the remaining balance is rejected.
async def test_payment_cannot_exceed_remaining_balance(admin):
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        admin, enrollment["id"], "17001.00"
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "payment_exceeds_balance"


# Tests that zero and negative payment amounts fail schema validation.
@pytest.mark.parametrize("amount", ["0.00", "-100.00"])
async def test_invalid_payment_amount_is_rejected(admin, amount):
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        admin, enrollment["id"], amount
    )

    assert response.status_code == 422


# Tests that cancelled enrollments cannot receive payments.
async def test_cannot_pay_cancelled_enrollment(admin):
    enrollment = await create_enrollment(admin, admin)

    cancel_response = await admin.patch(
        f"{API}/enrollments/{enrollment['id']}/status",
        headers=csrf(admin),
        json={"status": "cancelled"},
    )

    assert cancel_response.status_code == 200, cancel_response.text

    response = await record_payment(
        admin, enrollment["id"], "1000.00"
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "cancelled_enrollment"


# Tests that a Subadmin can record payments.
async def test_subadmin_can_record_payment(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        sub, enrollment["id"], "2000.00"
    )

    assert response.status_code == 201, response.text
    assert response.json()["amount"] == "2000.00"


# Tests that unauthenticated users cannot view payment summaries.

# Tests that an unauthenticated visitor cannot view payment summaries.
async def test_unauthenticated_cannot_view_payments(admin):
    import httpx
    from app.app import app

    enrollment = await create_enrollment(admin, admin)

    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
    ) as visitor:
        response = await visitor.get(
            f"{API}/payments/enrollments/{enrollment['id']}/summary"
        )

    assert response.status_code == 401, response.text



# Tests that every payment creation is recorded in the audit log.
async def test_payment_creation_is_audited(admin):
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        admin, enrollment["id"], "4000.00"
    )

    assert response.status_code == 201, response.text
    payment = response.json()

    async with session_maker() as db:
        actions = (
            await db.execute(
                text(
                    "SELECT action FROM audit_logs "
                    "WHERE entity_id = :id"
                ),
                {"id": payment["id"]},
            )
        ).scalars().all()

    assert "payment.created" in actions


# Tests that separate payments receive unique receipt numbers.
async def test_each_payment_has_unique_receipt_number(admin):
    enrollment = await create_enrollment(admin, admin)

    first = await record_payment(
        admin, enrollment["id"], "2000.00"
    )
    second = await record_payment(
        admin, enrollment["id"], "3000.00"
    )

    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text

    assert (
        first.json()["receipt_number"]
        != second.json()["receipt_number"]
    )


# Tests that Admin and Subadmin can retrieve an individual payment.
async def test_payment_can_be_retrieved_by_id(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    response = await record_payment(
        admin, enrollment["id"], "2500.00"
    )

    assert response.status_code == 201, response.text
    payment_id = response.json()["id"]

    admin_response = await admin.get(
        f"{API}/payments/{payment_id}"
    )
    assert admin_response.status_code == 200, admin_response.text

    sub_response = await sub.get(
        f"{API}/payments/{payment_id}"
    )
    assert sub_response.status_code == 200, sub_response.text

# Tests that an Admin can retrieve the payment listing.
async def test_admin_can_list_payments(admin):
    enrollment = await create_enrollment(admin, admin)
    await record_payment(admin, enrollment["id"], amount="5000")

    response = await admin.get(f"{API}/payments")

    assert response.status_code == 200, response.text
    data = response.json()

    assert data["total"] >= 1
    assert any(
        item["enrollment_id"] == enrollment["id"]
        for item in data["items"]
   )


# Tests that a Subadmin can retrieve the payment listing.
async def test_subadmin_can_list_payments(subadmin, admin):
    sub_client, _, _ = subadmin

    enrollment = await create_enrollment(admin, admin)
    await record_payment(admin, enrollment["id"], amount="5000")

    response = await sub_client.get(f"{API}/payments")

    assert response.status_code == 200, response.text
    data = response.json()
    assert data["total"] >= 1


# Tests that payment listing supports searching by receipt number.
async def test_payment_list_searches_by_receipt_number(admin):
    enrollment = await create_enrollment(admin, admin)
    payment = await record_payment(admin, enrollment["id"], amount="5000")

    assert payment.status_code == 201, payment.text
    receipt_number = payment.json()["receipt_number"]

    response = await admin.get(
        f"{API}/payments",
        params={"q": receipt_number},
    )

    assert response.status_code == 200, response.text
    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["receipt_number"] == receipt_number


# Tests that payment listing supports searching by student name.
async def test_payment_list_searches_by_student_name(admin):
    student = await create_student(admin)
    enrollment = await create_enrollment(
        admin,
        admin,
        student_id=student["id"],
    )
    await record_payment(admin, enrollment["id"], amount="5000")

    response = await admin.get(
        f"{API}/payments",
        params={"q": student["full_name"]},
    )

    assert response.status_code == 200, response.text
    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["enrollment_id"] == enrollment["id"]


# Tests that payment listing can filter by payment method.
# Tests that payment listing can filter by payment method.
async def test_payment_list_filters_by_payment_method(admin):
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin,
        enrollment["id"],
        amount="5000",
        payment_method="cash",
    )

    assert payment.status_code == 201, payment.text
    payment_id = payment.json()["id"]

    response = await admin.get(
        f"{API}/payments",
        params={"payment_method": "cash"},
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] >= 1
    assert any(
        item["id"] == payment_id
        and item["payment_method"] == "cash"
        for item in data["items"]
    )


# Tests that payment listing supports filtering by a date range.
async def test_payment_list_filters_by_date_range(admin):
    enrollment = await create_enrollment(admin, admin)

    await record_payment(
        admin,
        enrollment["id"],
        amount="5000",
        payment_date="2026-12-15",
    )

    response = await admin.get(
        f"{API}/payments",
        params={
            "date_from": "2026-12-15",
            "date_to": "2026-12-15",
        },
    )

    assert response.status_code == 200, response.text

    data = response.json()

    assert data["total"] == 1
    assert data["items"][0]["payment_date"] == "2026-12-15"


# Tests that an invalid payment date range is rejected.
async def test_payment_list_rejects_invalid_date_range(admin):
    response = await admin.get(
        f"{API}/payments",
        params={
            "date_from": "2026-12-20",
            "date_to": "2026-12-10",
        },
    )

    assert response.status_code == 400


# Tests that payment listing supports pagination.
async def test_payment_list_pagination(admin):
    enrollment = await create_enrollment(admin, admin)

    await record_payment(admin, enrollment["id"], amount="1000")
    await record_payment(admin, enrollment["id"], amount="2000")
    await record_payment(admin, enrollment["id"], amount="3000")

    response = await admin.get(
        f"{API}/payments",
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


# Tests that an unauthenticated visitor cannot list payments.
async def test_unauthenticated_cannot_list_payments():
    import httpx
    from app.app import app

    transport = httpx.ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test",
    ) as visitor:
        response = await visitor.get(f"{API}/payments")

    assert response.status_code == 401
# Tests that an Admin can update a payment and recalculate the balance.
async def test_admin_can_update_payment_and_recalculate_balance(admin):
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert payment.status_code == 201, payment.text

    payment_id = payment.json()["id"]

    response = await admin.patch(
        f"{API}/payments/{payment_id}",
        headers=csrf(admin),
        json={
            "amount": "7000.00",
            "payment_method": "bank_transfer",
        },
    )

    assert response.status_code == 200, response.text
    assert response.json()["amount"] == "7000.00"
    assert response.json()["payment_method"] == "bank_transfer"

    summary = await admin.get(
        f"{API}/payments/enrollments/{enrollment['id']}/summary"
    )

    assert summary.status_code == 200, summary.text
    assert summary.json()["amount_paid"] == "7000.00"
    assert summary.json()["balance"] == "10000.00"


# Tests that an Admin cannot update a payment beyond the available balance.
async def test_admin_cannot_update_payment_beyond_balance(admin):
    enrollment = await create_enrollment(admin, admin)

    first = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    second = await record_payment(
        admin, enrollment["id"], "10000.00"
    )

    assert first.status_code == 201, first.text
    assert second.status_code == 201, second.text

    response = await admin.patch(
        f"{API}/payments/{first.json()['id']}",
        headers=csrf(admin),
        json={"amount": "8000.00"},
    )

    assert response.status_code == 400, response.text
    assert response.json()["error"]["code"] == "payment_exceeds_balance"


# Tests that a Subadmin cannot update a payment.
async def test_subadmin_cannot_update_payment(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert payment.status_code == 201, payment.text

    response = await sub.patch(
        f"{API}/payments/{payment.json()['id']}",
        headers=csrf(sub),
        json={"amount": "6000.00"},
    )

    assert response.status_code == 403, response.text


# Tests that an Admin can update a payment and the change is audited.
async def test_payment_update_is_audited(admin):
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert payment.status_code == 201, payment.text

    payment_id = payment.json()["id"]

    response = await admin.patch(
        f"{API}/payments/{payment_id}",
        headers=csrf(admin),
        json={"amount": "6000.00"},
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
                      AND action = 'payment.updated'
                    """
                ),
                {"id": payment_id},
            )
        ).mappings().one_or_none()

    assert audit is not None
    assert audit["old_values"]["amount"] == "5000.00"
    assert audit["new_values"]["amount"] == "6000.00"


# Tests that an Admin can permanently delete a payment and recalculate the balance.
async def test_admin_can_delete_payment_and_recalculate_balance(admin):
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert payment.status_code == 201, payment.text

    payment_id = payment.json()["id"]

    response = await admin.delete(
        f"{API}/payments/{payment_id}",
        headers=csrf(admin),
    )

    assert response.status_code == 204, response.text

    summary = await admin.get(
        f"{API}/payments/enrollments/{enrollment['id']}/summary"
    )

    assert summary.status_code == 200, summary.text
    assert Decimal(summary.json()["amount_paid"]) == Decimal("0.00")
    assert summary.json()["balance"] == "17000.00"
    assert summary.json()["payment_status"] == "unpaid"

    history = await admin.get(
        f"{API}/payments/enrollments/{enrollment['id']}/history"
    )

    assert history.status_code == 200, history.text
    assert all(
        item["id"] != payment_id
        for item in history.json()
    )

    deleted_payment = await admin.get(
        f"{API}/payments/{payment_id}"
    )
    assert deleted_payment.status_code == 404


# Tests that a Subadmin cannot permanently delete a payment.
async def test_subadmin_cannot_delete_payment(admin, subadmin):
    sub, _, _ = subadmin
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin, enrollment["id"], "5000.00"
    )
    assert payment.status_code == 201, payment.text

    response = await sub.delete(
        f"{API}/payments/{payment.json()['id']}",
        headers=csrf(sub),
    )

    assert response.status_code == 403, response.text

    # Confirm that the payment still exists.
    check = await admin.get(
        f"{API}/payments/{payment.json()['id']}"
    )
    assert check.status_code == 200, check.text


# Tests that deleting a payment preserves its original details in the audit log.
async def test_deleted_payment_audit_history_is_preserved(admin):
    enrollment = await create_enrollment(admin, admin)

    payment = await record_payment(
        admin, enrollment["id"], "4500.00"
    )
    assert payment.status_code == 201, payment.text

    payment_data = payment.json()
    payment_id = payment_data["id"]

    response = await admin.delete(
        f"{API}/payments/{payment_id}",
        headers=csrf(admin),
    )
    assert response.status_code == 204, response.text

    async with session_maker() as db:
        audit = (
            await db.execute(
                text(
                    """
                    SELECT action, old_values
                    FROM audit_logs
                    WHERE entity_id = :id
                      AND action = 'payment.deleted'
                    """
                ),
                {"id": payment_id},
            )
        ).mappings().one_or_none()

    assert audit is not None
    assert audit["action"] == "payment.deleted"
    assert audit["old_values"]["receipt_number"] == payment_data["receipt_number"]
    assert audit["old_values"]["amount"] == "4500.00"
