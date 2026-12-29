"""Pages of a signed-in public account. Every query is scoped to that account; nothing here reads
student records, and an email match never connects an account to one."""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.Schema.PublicAuth import Account, ProfileUpdate
from app.database import get_async_session
from app.dependencies.public_auth import get_public_user
from app.models.PublicUser import PublicUser
from app.repositories import public_account_repository as repo

router = APIRouter(prefix="/account", tags=["Public account"])


async def account_out(db: AsyncSession, user: PublicUser) -> Account:
    return Account(id=user.id, full_name=user.full_name, email=user.email,
                   has_password=user.password_hash is not None, providers=await repo.providers_for(db, user.id))


@router.get("/me", response_model=Account)
async def me(user: PublicUser = Depends(get_public_user), db: AsyncSession = Depends(get_async_session)):
    return await account_out(db, user)


@router.patch("/profile", response_model=Account)
async def update_profile(data: ProfileUpdate, user: PublicUser = Depends(get_public_user),
                         db: AsyncSession = Depends(get_async_session)):
    user.full_name = data.full_name
    await db.commit()
    return await account_out(db, user)


@router.get("/enrollments", response_model=list[dict])
async def my_enrollments(_: PublicUser = Depends(get_public_user)):
    # Intentionally empty until the academy has a staff-approved way to link a student record.
    return []
