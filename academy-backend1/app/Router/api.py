from fastapi import APIRouter
from app.Router.auth import router as auth_router
from app.Router.public import router as public_router
from app.Router.settings import router as settings_router
from app.Router.users import router as users_router

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth_router)
api_router.include_router(users_router)
api_router.include_router(public_router)
api_router.include_router(settings_router)
