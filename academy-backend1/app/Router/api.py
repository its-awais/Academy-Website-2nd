
from fastapi import APIRouter

from app.Router.auth import router as auth_router
from app.Router.public import router as public_router
from app.Router.settings import router as settings_router
from app.Router.users import router as users_router
from app.Router.student import router as students_router
from app.Router.course import router as courses_router
from app.Router import payment
from app.Router.enrollment import router as enrollments_router
from app.Router.attendance import router as attendance_router
from app.Router.dashboard import router as dashboard_router
from app.Router.public_auth import router as public_auth_router
from app.Router.account import router as account_router


api_router = APIRouter(prefix="/api/v1")

api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(public_router)
api_router.include_router(settings_router)
api_router.include_router(students_router)
api_router.include_router(courses_router)
api_router.include_router(enrollments_router)
api_router.include_router(payment.router)
api_router.include_router(attendance_router)
api_router.include_router(dashboard_router)

api_router.include_router(public_auth_router)
api_router.include_router(account_router)
