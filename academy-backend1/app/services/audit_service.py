from sqlalchemy.ext.asyncio import AsyncSession
from app.models.AuditLog import AuditLog
from app.models.User import User


def record(db: AsyncSession, *, actor: User | None, action: str, entity_type: str,
           entity_id: str | None = None, old: dict | None = None, new: dict | None = None,
           reason: str | None = None, request_id: str | None = None) -> None:
    """Adds an audit row to the CURRENT transaction (no commit here), so the audit
    record and the business change succeed or fail together."""
    db.add(AuditLog(
        actor_id=actor.id if actor else None,
        actor_role=actor.role.value if actor else None,
        action=action, entity_type=entity_type, entity_id=entity_id,
        old_values=old, new_values=new, reason=reason, request_id=request_id,
    ))
