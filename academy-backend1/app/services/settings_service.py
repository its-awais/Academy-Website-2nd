from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.SystemSetting import SystemSetting
from app.models.User import User
from app.services import audit_service

# Shown until the Admin fills them in (Settings page).
DEFAULTS: dict[str, str] = {
    "academy_name": "Academy",
    "tagline": "Computer courses taught in a real classroom",
    "about_text": "We are a computer training academy. Our courses are taught in person, in small batches, by experienced teachers.",
    "address": "", "phone": "", "email": "", "opening_hours": "",
}


async def get_academy_info(db: AsyncSession) -> dict[str, str]:
    rows = (await db.execute(select(SystemSetting).where(SystemSetting.key.in_(DEFAULTS)))).scalars().all()
    stored = {r.key: r.value for r in rows}
    return {k: (stored[k] if k in stored else default) for k, default in DEFAULTS.items()}


async def update_academy_info(db: AsyncSession, actor: User, changes: dict[str, str], request_id: str | None) -> dict[str, str]:
    old = await get_academy_info(db)
    changes = {k: v.strip() for k, v in changes.items() if k in DEFAULTS and v is not None and v.strip() != old[k]}
    for key, value in changes.items():
        row = await db.get(SystemSetting, key)
        if row is None:
            db.add(SystemSetting(key=key, value=value, updated_by_id=actor.id))
        else:
            row.value, row.updated_by_id = value, actor.id
    if changes:
        audit_service.record(db, actor=actor, action="settings.updated", entity_type="system_settings",
                             old={k: old[k] for k in changes}, new=changes, request_id=request_id)
        await db.commit()
    return await get_academy_info(db)
