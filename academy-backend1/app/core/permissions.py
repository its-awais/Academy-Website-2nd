
"""Single source of truth for who may do what. Enforced on the backend by
require_permission(); the frontend only mirrors this list to hide menu items."""

from enum import Enum

from app.models.User import Role


class Permission(str, Enum):
    USERS_MANAGE = "users:manage"
    SETTINGS_MANAGE = "settings:manage"
    SETTINGS_VIEW = "settings:view"

    STUDENTS_VIEW = "students:view"
    STUDENTS_CREATE = "students:create"
    STUDENTS_UPDATE = "students:update"
    STUDENTS_DEACTIVATE = "students:deactivate"

    TEACHERS_VIEW = "teachers:view"
    TEACHERS_MANAGE = "teachers:manage"

    COURSES_VIEW = "courses:view"
    COURSES_CREATE = "courses:create"
    COURSES_MANAGE = "courses:manage"
    COURSE_FEES_MANAGE = "course_fees:manage"

    BATCHES_VIEW = "batches:view"
    BATCHES_MANAGE = "batches:manage"

    ENROLLMENTS_VIEW = "enrollments:view"
    ENROLLMENTS_MANAGE = "enrollments:manage"

    ATTENDANCE_VIEW = "attendance:view"
    ATTENDANCE_MARK = "attendance:mark"
    ATTENDANCE_CORRECT = "attendance:correct"

    PAYMENTS_VIEW = "payments:view"
    PAYMENTS_CREATE = "payments:create"
    PAYMENTS_CORRECT = "payments:correct"

    DISCOUNTS_MANAGE = "discounts:manage"

    EXAMS_VIEW = "exams:view"
    EXAMS_MANAGE = "exams:manage"

    CERTIFICATES_VIEW = "certificates:view"
    CERTIFICATES_MANAGE = "certificates:manage"

    REPORTS_GENERATE = "reports:generate"
    AUDIT_VIEW = "audit:view"


# Lists permissions reserved for Admin.
_ADMIN_ONLY = {
    Permission.USERS_MANAGE,
    Permission.SETTINGS_MANAGE,
    Permission.STUDENTS_DEACTIVATE,
    Permission.COURSES_MANAGE,
    Permission.COURSE_FEES_MANAGE,
    Permission.ATTENDANCE_CORRECT,
    Permission.PAYMENTS_CORRECT,
    Permission.DISCOUNTS_MANAGE,
    Permission.CERTIFICATES_MANAGE,
}


ROLE_PERMISSIONS: dict[Role, frozenset[Permission]] = {
    Role.admin: frozenset(Permission),
    Role.subadmin: frozenset(
        p for p in Permission if p not in _ADMIN_ONLY
    ),
}


# Checks whether a role has a particular permission.
def has_permission(role: Role, permission: Permission) -> bool:
    return permission in ROLE_PERMISSIONS.get(role, frozenset())


# Returns all permission values assigned to a role.
def permissions_for(role: Role) -> list[str]:
    return sorted(p.value for p in ROLE_PERMISSIONS.get(role, frozenset()))
