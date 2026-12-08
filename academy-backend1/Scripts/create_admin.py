"""Bootstrap the single main Admin account. No credentials live in this file.

  ADMIN_EMAIL=you@example.com ADMIN_FULL_NAME="Your Name" ADMIN_PASSWORD=... uv run python Scripts/create_admin.py
Any value not provided as an environment variable is asked for interactively.
"""
import asyncio
import getpass
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select  # noqa: E402
from app.core.security import check_password_strength, hash_password  # noqa: E402
from app.database import session_maker  # noqa: E402
from app.models import Role, User  # noqa: E402
from app.services import audit_service  # noqa: E402


async def create_admin(email: str, full_name: str, password: str) -> None:
    problem = check_password_strength(password)
    if problem:
        sys.exit(problem)
    async with session_maker() as db:
        if (await db.execute(select(User).where(User.role == Role.admin))).scalar_one_or_none():
            sys.exit("An Admin account already exists. Only one main Admin is allowed.")
        user = User(full_name=full_name.strip(), email=email.strip().lower(), role=Role.admin,
                    password_hash=hash_password(password))
        db.add(user)
        await db.flush()
        audit_service.record(db, actor=None, action="user.admin_bootstrapped", entity_type="user", entity_id=str(user.id))
        await db.commit()
    print(f"Admin created: {email.strip().lower()}")


if __name__ == "__main__":
    asyncio.run(create_admin(
        os.environ.get("ADMIN_EMAIL") or input("Admin email: "),
        os.environ.get("ADMIN_FULL_NAME") or input("Admin full name: "),
        os.environ.get("ADMIN_PASSWORD") or getpass.getpass("Admin password: "),
    ))
