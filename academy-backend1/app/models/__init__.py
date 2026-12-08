# Import every model so Alembic autogenerate and Base.metadata see the full schema.
from app.models.User import Role, User  # noqa: F401
from app.models.RefreshToken import RefreshToken  # noqa: F401
from app.models.AuditLog import AuditLog  # noqa: F401
from app.models.Course import Course  # noqa: F401
from app.models.SystemSetting import SystemSetting  # noqa: F401
