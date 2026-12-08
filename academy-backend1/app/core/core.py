from contextlib import asynccontextmanager
from app.database import engine


@asynccontextmanager
async def lifespan(app):
    # Schema is managed ONLY by Alembic migrations (no create_all).
    yield
    await engine.dispose()
