
import asyncio
import getpass
import sys
from pathlib import Path
from datetime import datetime, timezone

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import select

from app.database import session_maker
from app.models import Role, User
from app.core.security import check_password_strength, hash_password
from app.repositories import refresh_token_repository as tokens
from app.services import audit_service


async def reset_admin(email: str, password: str):
    async with session_maker() as db:
        result = await db.execute(
            select(User).where(
                User.email == email.lower(),
                User.role == Role.admin,
            )
        )

        user = result.scalar_one_or_none()

        if user is None:
            print("Admin account not found.")
            return

        user.password_hash = hash_password(password)
        user.must_change_password = False
        user.failed_login_count = 0
        user.locked_until = None

        await tokens.revoke_all_for_user(
            db, user.id, datetime.now(timezone.utc)
        )

        audit_service.record(
            db,
            actor=None,
            action="auth.admin_password_reset",
            entity_type="user",
            entity_id=str(user.id),
            reason="Local admin password reset",
        )

        await db.commit()

        print("Admin password reset successfully!")


if __name__ == "__main__":
    email = input("aa4679048@gmail.com").strip()
    password = getpass.getpass("Enter new password: ")
    confirm = getpass.getpass("Confirm new password: ")

    if password != confirm:
        sys.exit("Passwords do not match.")

    problem = check_password_strength(password)


    if problem:
        sys.exit(problem)

    asyncio.run(reset_admin(email, password))
