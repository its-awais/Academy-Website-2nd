from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.Schema.Public import AcademyInfo, PublicCourse
from app.core.errors import AppError
from app.database import get_async_session
from app.repositories import course_repository
from app.services import settings_service

# No authentication: visitors can browse. Only whitelisted fields are ever returned.
router = APIRouter(prefix="/public", tags=["Public website"])


@router.get("/courses", response_model=list[PublicCourse])
async def public_courses(q: str | None = Query(None, max_length=100), db: AsyncSession = Depends(get_async_session)):
    return await course_repository.list_active(db, q)


@router.get("/courses/{slug}", response_model=PublicCourse)
async def public_course(slug: str, db: AsyncSession = Depends(get_async_session)):
    course = await course_repository.get_active_by_slug(db, slug)
    if course is None:
        raise AppError(404, "not_found", "Course not found")
    return course


@router.get("/academy-info", response_model=AcademyInfo)
async def academy_info(db: AsyncSession = Depends(get_async_session)):
    return await settings_service.get_academy_info(db)
