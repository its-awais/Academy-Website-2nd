
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import Permission, has_permission
from app.models.User import User
from app.repositories import dashboard_repository


# Collects dashboard statistics according to the user's permissions.
async def get_dashboard(
    db: AsyncSession,
    user: User,
) -> dict:
    dashboard = {}

    # Include student statistics when the user can view students.
    if has_permission(user.role, Permission.STUDENTS_VIEW):
        dashboard["active_students"] = (
            await dashboard_repository.count_active_students(db)
        )

    # Include course statistics when the user can view courses.
    if has_permission(user.role, Permission.COURSES_VIEW):
        dashboard["active_courses"] = (
            await dashboard_repository.count_active_courses(db)
        )

    # Include enrollment statistics when the user can view enrollments.
    if has_permission(user.role, Permission.ENROLLMENTS_VIEW):
        dashboard["active_enrollments"] = (
            await dashboard_repository.count_active_enrollments(db)
        )

    # Include payment statistics when the user can view payments.
    if has_permission(user.role, Permission.PAYMENTS_VIEW):
        dashboard["total_payments_collected"] = (
            await dashboard_repository.get_total_payments_collected(db)
        )

        dashboard["outstanding_balance"] = (
            await dashboard_repository.get_outstanding_balance(db)
        )

        dashboard["monthly_payments"] = (
            await dashboard_repository.get_monthly_payments(
                db,
                date.today(),
            )
        )

    # Include today's attendance when the user can view attendance.
    if has_permission(user.role, Permission.ATTENDANCE_VIEW):
        dashboard["today_attendance"] = (
            await dashboard_repository.get_today_attendance_summary(
                db,
                date.today(),
            )
        )

    return dashboard
