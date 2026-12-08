from collections.abc import AsyncGenerator
from sqlalchemy import pool
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase
from config import setting


class Base(DeclarativeBase):
    pass


_engine_kwargs: dict = {"echo": setting.DEBUG}
if setting.ENVIRONMENT == "test":
    _engine_kwargs["poolclass"] = pool.NullPool  # no cross-event-loop connection reuse in tests
else:
    _engine_kwargs.update(pool_size=10, max_overflow=20, pool_pre_ping=True)

engine = create_async_engine(setting.DATABASE_URL, **_engine_kwargs)
session_maker = async_sessionmaker(engine, expire_on_commit=False)


async def get_async_session() -> AsyncGenerator[AsyncSession, None]:
    async with session_maker() as session:
        yield session
