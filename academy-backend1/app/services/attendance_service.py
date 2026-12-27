
import uuid
from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError

from app.core.errors import AppError
from app.models.Attendance import Attendance
from app.models.Enrollment import Enrollment
from app.models.User import User
from app.repositories import attendance_repository as repo
from app.repositories import enrollment_respository as enrollment_repo
from app.Schema.Attendance import AttendanceCreate, AttendanceUpdate
from app.services import audit_service


# Creates a safe snapshot of attendance information for audit logs.
def _snapshot(attendance: Attendance) -> dict:
    return {
        "enrollment_id": str(attendance.enrollment_id),
        "attendance_date": attendance.attendance_date.isoformat(),
        "status": attendance.status,
        "remarks": attendance.remarks,
        "marked_by_id": str(attendance.marked_by_id),
    }


# Finds an enrollment or raises a 404 error.
async def _get_enrollment(
    db: AsyncSession,
    enrollment_id: uuid.UUID,
) -> Enrollment:
    enrollment = await enrollment_repo.get_by_id(db, enrollment_id)

    if enrollment is None:
        raise AppError(404, "not_found", "Enrollment not found")

    return enrollment

# Marks attendance after verifying the enrollment and checking for duplicates.
async def mark_attendance(
    db: AsyncSession,
    actor: User,
    data: AttendanceCreate,
    request_id: str | None = None,
) -> Attendance:
    try:
        enrollment = await _get_enrollment(db, data.enrollment_id)

        if enrollment.status == "cancelled":
            raise AppError(
                400,
                "cancelled_enrollment",
                "Cannot mark attendance for a cancelled enrollment",
            )

        existing = await repo.get_by_enrollment_date(
            db,
            enrollment.id,
            data.attendance_date,
        )

        if existing is not None:
            raise AppError(
                409,
                "attendance_exists",
                "Attendance has already been marked for this enrollment and date",
            )

        attendance = Attendance(
            enrollment_id=enrollment.id,
            attendance_date=data.attendance_date,
            status=data.status,
            marked_by_id=actor.id,
            remarks=data.remarks,
        )

        await repo.create(db, attendance)

        audit_service.record(
            db,
            actor=actor,
            action="attendance.created",
            entity_type="attendance",
            entity_id=str(attendance.id),
            new=_snapshot(attendance),
            request_id=request_id,
        )

        await db.commit()

        attendance = await repo.get_by_id(db, attendance.id)
        if attendance is None:
          raise AppError(
           404,
          "attendance_not_found",
          "Attendance record not found",
    )
        return attendance

    except AppError:
        await db.rollback()
        raise

    except IntegrityError:
        await db.rollback()
        raise AppError(
            409,
            "attendance_conflict",
            "Attendance already exists for this enrollment and date",
        )

    except Exception:
        await db.rollback()
        raise
# Retrieves an attendance record or raises a 404 error.
async def get_attendance(
    db: AsyncSession,
    attendance_id: uuid.UUID,
) -> Attendance:
    attendance = await repo.get_by_id(db, attendance_id)

    if attendance is None:
        raise AppError(
            404,
            "attendance_not_found",
            "Attendance record not found",
        )

    return attendance
# Returns attendance records with optional filters and pagination.
async def list_attendance(
    db: AsyncSession,
    attendance_date: date | None = None,
    status: str | None = None,
    student_id: uuid.UUID | None = None,
    course_id: uuid.UUID | None = None,
    offset: int = 0,
    limit: int = 20,
) -> tuple[list[Attendance], int]:
    return await repo.list_attendance(
        db,
        attendance_date=attendance_date,
        status=status,
        student_id=student_id,
        course_id=course_id,
        offset=offset,
        limit=limit,
    )
# Corrects an attendance record and saves its previous and updated values in the audit log.
async def correct_attendance(
    db: AsyncSession,
    actor: User,
    attendance_id: uuid.UUID,
    data: AttendanceUpdate,
    request_id: str | None = None,
) -> Attendance:
    try:
        attendance = await get_attendance(db, attendance_id)

        old_snapshot = _snapshot(attendance)

        update_data = {
            field: getattr(data, field)
            for field in data.model_fields_set
        }

        await repo.update(db, attendance, update_data)

        audit_service.record(
            db,
            actor=actor,
            action="attendance.corrected",
            entity_type="attendance",
            entity_id=str(attendance.id),
            old=old_snapshot,
            new=_snapshot(attendance),
            request_id=request_id,
        )

        await db.commit()

        attendance = await repo.get_by_id(db, attendance.id)

        return attendance

    except AppError:    
        await db.rollback()
        raise

    except Exception:
        await db.rollback()
        raise