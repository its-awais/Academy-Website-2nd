# Import every model so Alembic autogenerate and Base.metadata see the full schema.
from app.models.User import Role, User  # noqa: F401
from app.models.RefreshToken import RefreshToken  # noqa: F401
from app.models.AuditLog import AuditLog  # noqa: F401
from app.models.Course import Course  # noqa: F401
from app.models.SystemSetting import SystemSetting  # noqa: F401
from app.models.Student import Student  # noqa: F401
from app.models.Enrollment import Enrollment  # noqa: F401
from app.models.payment import Payment  # noqa: F401
from app.models.Attendance import Attendance  # noqa: F401
from app.models.PublicUser import PublicUser  # noqa: F401
from app.models.PublicRefreshToken import PublicRefreshToken  # noqa: F401
from app.models.SocialIdentity import SocialIdentity  # noqa: F401
from app.models.EmailVerification import EmailVerification  # noqa: F401
