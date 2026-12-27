
# Defines payment endpoints and enforces payment permissions.

import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.Common import Page
from app.Schema.Payment import (
    EnrollmentPaymentSummary,
    PaymentCreate,
    PaymentRead,
    PaymentUpdate,
)
from app.core.errors import AppError
from app.core.permissions import Permission
from app.database import get_async_session
from app.dependencies.pagination import PageParams, page_params
from app.dependencies.require_permission import require_permission
from app.models.User import User
from app.repositories import payment_repository
from app.services import payment_service


router = APIRouter(prefix="/payments", tags=["Payments"])


# Lists payments with search, filters, and pagination.
@router.get("", response_model=Page[PaymentRead])
async def list_payments(
    q: str | None = Query(None, max_length=100),
    payment_method: str | None = Query(
        None,
        pattern="^(cash|bank_transfer|online_payment)$",
    ),
    date_from: date | None = None,
    date_to: date | None = None,
    p: PageParams = Depends(page_params),
    _: User = Depends(require_permission(Permission.PAYMENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    if date_from and date_to and date_from > date_to:
        raise AppError(
            400,
            "invalid_date_range",
            "Start date cannot be after end date",
        )

    rows, total = await payment_repository.list_payments(
        db,
        q=q,
        payment_method=payment_method,
        date_from=date_from,
        date_to=date_to,
        offset=p.offset,
        limit=p.page_size,
    )

    return Page[PaymentRead](
        items=rows,
        total=total,
        page=p.page,
        page_size=p.page_size,
    )


# Records a payment and generates its receipt.
@router.post("", response_model=PaymentRead, status_code=201)
async def create_payment(
    data: PaymentCreate,
    request: Request,
    actor: User = Depends(require_permission(Permission.PAYMENTS_CREATE)),
    db: AsyncSession = Depends(get_async_session),
):
    return await payment_service.create_payment(
        db, actor, data, request.state.request_id
    )


# Retrieves payment history for an enrollment.
@router.get(
    "/enrollments/{enrollment_id}/history",
    response_model=list[PaymentRead],
)
async def get_payment_history(
    enrollment_id: uuid.UUID,
    _: User = Depends(require_permission(Permission.PAYMENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    return await payment_service.get_payment_history(db, enrollment_id)


# Retrieves the current financial summary for an enrollment.
@router.get(
    "/enrollments/{enrollment_id}/summary",
    response_model=EnrollmentPaymentSummary,
)
async def get_payment_summary(
    enrollment_id: uuid.UUID,
    _: User = Depends(require_permission(Permission.PAYMENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    return await payment_service.get_payment_summary(db, enrollment_id)


# Retrieves one payment using its UUID.
@router.get("/{payment_id}", response_model=PaymentRead)
async def get_payment(
    payment_id: uuid.UUID,
    _: User = Depends(require_permission(Permission.PAYMENTS_VIEW)),
    db: AsyncSession = Depends(get_async_session),
):
    return await payment_service.get_payment(db, payment_id)


# Updates a payment; only Admin has payment correction permission.
@router.patch("/{payment_id}", response_model=PaymentRead)
async def update_payment(
    payment_id: uuid.UUID,
    data: PaymentUpdate,
    request: Request,
    actor: User = Depends(require_permission(Permission.PAYMENTS_CORRECT)),
    db: AsyncSession = Depends(get_async_session),
):
    return await payment_service.update_payment(
        db,
        actor,
        payment_id,
        data,
        request.state.request_id,
    )


# Permanently deletes a payment; only Admin has payment correction permission.
@router.delete("/{payment_id}", status_code=204)
async def delete_payment(
    payment_id: uuid.UUID,
    request: Request,
    actor: User = Depends(require_permission(Permission.PAYMENTS_CORRECT)),
    db: AsyncSession = Depends(get_async_session),
):
    await payment_service.delete_payment(
        db,
        actor,
        payment_id,
        request.state.request_id,
    )
    return Response(status_code=204)
