
import { useState } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock3,
  Plus,
  UserRound,
  X,
  XCircle,
  Pencil,
} from "lucide-react";

import { useAuth } from "@/features/auth/AuthContext";
import { ApiError } from "@/lib/api";
import type {
  Attendance,
  AttendanceStatus,
  Enrollment,
} from "@/types/api";

import {
  PAGE_SIZE,
  useAttendance,
  useMarkAttendance,
  useCorrectAttendance,
} from "./api";

import { useEnrollments } from "@/features/enrollments/api";

// Describes the available attendance status filters.
type StatusFilter = "all" | AttendanceStatus;

// Extracts a readable message from an API error.
function getError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Formats an attendance date for display.
function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// Returns the visual style for an attendance status.
function getStatusStyle(status: AttendanceStatus): string {
  switch (status) {
    case "present":
      return "bg-emerald-50 text-emerald-700";
    case "absent":
      return "bg-red-50 text-red-700";
    case "leave":
      return "bg-amber-50 text-amber-700";
  }
}

// Displays the administration page for managing attendance.
export default function AttendancePage() {
  const { can } = useAuth();

  const canMark = can("attendance:mark");
  const canCorrect = can("attendance:correct");

  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [attendanceDate, setAttendanceDate] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [selectedAttendance, setSelectedAttendance] =
    useState<Attendance | null>(null);

  const [enrollmentId, setEnrollmentId] = useState("");
  const [newStatus, setNewStatus] =
    useState<AttendanceStatus>("present");
  const [remarks, setRemarks] = useState("");
  const [actionError, setActionError] = useState("");

  const attendanceQuery = useAttendance({
    page,
    attendance_date: attendanceDate || undefined,
    status: filter === "all" ? undefined : filter,
  });

  // Loads active enrollments for the mark attendance form.
  const enrollmentsQuery = useEnrollments({
    page: 1,
    q: "",
    status: "active",
  });

  const markMutation = useMarkAttendance();
  const correctMutation = useCorrectAttendance();

  const attendance = attendanceQuery.data?.items ?? [];
  const total = attendanceQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const enrollments: Enrollment[] =
    enrollmentsQuery.data?.items ?? [];

  // Counts present records on the current page.
  const presentCount = attendance.filter(
    (record) => record.status === "present"
  ).length;

  // Counts absent records on the current page.
  const absentCount = attendance.filter(
    (record) => record.status === "absent"
  ).length;

  // Counts leave records on the current page.
  const leaveCount = attendance.filter(
    (record) => record.status === "leave"
  ).length;

  // Changes the attendance status filter and resets pagination.
  function handleFilter(value: StatusFilter) {
    setFilter(value);
    setPage(1);
  }

  // Changes the attendance date filter and resets pagination.
  function handleDateChange(value: string) {
    setAttendanceDate(value);
    setPage(1);
  }

  // Opens the mark attendance form with default values.
  function openCreateForm() {
    setActionError("");
    setEnrollmentId("");
    setNewStatus("present");
    setRemarks("");
    setShowCreate(true);
  }

  // Opens the correction form for an existing attendance record.
  function openCorrectionForm(record: Attendance) {
    setActionError("");
    setSelectedAttendance(record);
    setNewStatus(record.status);
    setRemarks(record.remarks ?? "");
  }

  // Marks attendance for the selected enrollment.
  async function handleMarkAttendance() {
    if (!enrollmentId || !attendanceDate) {
      setActionError("Please select an enrollment and attendance date.");
      return;
    }

    setActionError("");

    try {
      await markMutation.mutateAsync({
        enrollment_id: enrollmentId,
        attendance_date: attendanceDate,
        status: newStatus,
        remarks: remarks.trim() || null,
      });

      setShowCreate(false);
    } catch (error) {
      setActionError(getError(error));
    }
  }

  // Corrects an existing attendance record.
  async function handleCorrection() {
    if (!selectedAttendance) return;

    setActionError("");

    try {
      await correctMutation.mutateAsync({
        attendanceId: selectedAttendance.id,
        data: {
          status: newStatus,
          remarks: remarks.trim() || null,
        },
      });

      setSelectedAttendance(null);
    } catch (error) {
      setActionError(getError(error));
    }
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-indigo-600">
            Academy management
          </p>

          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Attendance
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Mark and manage student daily attendance.
          </p>
        </div>

        {canMark && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus size={18} />
            Mark attendance
          </button>
        )}
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Total records
            </p>
            <ClipboardCheck className="text-indigo-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {total}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Matching current filters
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Present on this page
            </p>
            <CheckCircle2 className="text-emerald-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {presentCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Students present
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Absent on this page
            </p>
            <XCircle className="text-red-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {absentCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Students absent
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Leave on this page
            </p>
            <Clock3 className="text-amber-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {leaveCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Students on leave
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="w-full md:max-w-xs">
            <label
              htmlFor="attendance-date-filter"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Attendance date
            </label>

            <input
              id="attendance-date-filter"
              type="date"
              value={attendanceDate}
              onChange={(event) => handleDateChange(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All"],
                ["present", "Present"],
                ["absent", "Absent"],
                ["leave", "Leave"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => handleFilter(value)}
                className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                  filter === value
                    ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200"
                    : "bg-slate-50 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* API action error */}
      {actionError && !showCreate && !selectedAttendance && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}

          <button
            type="button"
            onClick={() => setActionError("")}
            aria-label="Dismiss error"
          >
            <X size={17} />
          </button>
        </div>
      )}

      {/* Attendance table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">
            Attendance records
          </h2>

          <p className="text-xs text-slate-500">
            {total} record{total === 1 ? "" : "s"} found
          </p>
        </div>

        {attendanceQuery.isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          </div>
        ) : attendanceQuery.isError ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <p className="font-semibold text-slate-900">
              Could not load attendance
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {getError(attendanceQuery.error)}
            </p>

            <button
              type="button"
              onClick={() => attendanceQuery.refetch()}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : attendance.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="rounded-full bg-slate-100 p-4">
              <CalendarDays size={25} className="text-slate-400" />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              No attendance records found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Try changing your date or status filter.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Course</th>
                    <th className="px-5 py-3 font-semibold">Date</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Remarks</th>

                    {canCorrect && (
                      <th className="px-5 py-3 text-right font-semibold">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {attendance.map((record) => (
                    <tr
                      key={record.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                            <UserRound size={16} />
                          </div>

                          <span className="font-semibold text-slate-900">
                            {record.student_name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-800">
                        {record.course_name}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatDate(record.attendance_date)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(record.status)}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {record.status.charAt(0).toUpperCase() +
                            record.status.slice(1)}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {record.remarks || "—"}
                      </td>

                      {canCorrect && (
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => openCorrectionForm(record)}
                              title="Correct attendance"
                              aria-label={`Correct attendance for ${record.student_name}`}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              <Pencil size={16} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                Showing {(page - 1) * PAGE_SIZE + 1}–
                {Math.min(page * PAGE_SIZE, total)} of {total}
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || attendanceQuery.isFetching}
                  onClick={() => setPage((current) => current - 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={18} />
                </button>

                <span className="min-w-24 text-center text-sm font-medium text-slate-700">
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  disabled={
                    page >= totalPages || attendanceQuery.isFetching
                  }
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Mark attendance modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mark-attendance-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div className="rounded-xl bg-indigo-50 p-3 text-indigo-700">
                <ClipboardCheck size={22} />
              </div>

              <button
                type="button"
                onClick={() => setShowCreate(false)}
                disabled={markMutation.isPending}
                aria-label="Close form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={19} />
              </button>
            </div>

            <h3
              id="mark-attendance-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >
              Mark attendance
            </h3>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="attendance-enrollment"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Student enrollment
                </label>

                {enrollmentsQuery.isLoading ? (
                  <p className="text-sm text-slate-500">
                    Loading enrollments...
                  </p>
                ) : enrollmentsQuery.isError ? (
                  <p className="text-sm text-red-600">
                    {getError(enrollmentsQuery.error)}
                  </p>
                ) : (
                  <select
                    id="attendance-enrollment"
                    value={enrollmentId}
                    onChange={(event) =>
                      setEnrollmentId(event.target.value)
                    }
                    disabled={markMutation.isPending}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Select student enrollment</option>

                    {enrollments.map((enrollment) => (
                      <option
                        key={enrollment.id}
                        value={enrollment.id}
                      >
                        {enrollment.student_name} — {enrollment.course_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label
                  htmlFor="mark-attendance-date"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Attendance date
                </label>

                <input
                  id="mark-attendance-date"
                  type="date"
                  value={attendanceDate}
                  onChange={(event) =>
                    setAttendanceDate(event.target.value)
                  }
                  disabled={markMutation.isPending}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label
                  htmlFor="mark-attendance-status"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Status
                </label>

                <select
                  id="mark-attendance-status"
                  value={newStatus}
                  onChange={(event) =>
                    setNewStatus(event.target.value as AttendanceStatus)
                  }
                  disabled={markMutation.isPending}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="leave">Leave</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="mark-attendance-remarks"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Remarks (optional)
                </label>

                <textarea
                  id="mark-attendance-remarks"
                  rows={3}
                  maxLength={500}
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  disabled={markMutation.isPending}
                  placeholder="Add remarks..."
                  className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {actionError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                disabled={markMutation.isPending}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleMarkAttendance}
                disabled={
                  markMutation.isPending ||
                  enrollmentsQuery.isLoading ||
                  enrollments.length === 0
                }
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {markMutation.isPending ? "Please wait..." : "Save attendance"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Correct attendance modal */}
      {selectedAttendance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="correct-attendance-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div className="rounded-xl bg-indigo-50 p-3 text-indigo-700">
                <Pencil size={22} />
              </div>

              <button
                type="button"
                onClick={() => setSelectedAttendance(null)}
                disabled={correctMutation.isPending}
                aria-label="Close correction"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={19} />
              </button>
            </div>

            <h3
              id="correct-attendance-title"
              className="mt-4 text-lg font-bold text-slate-900"
            >
              Correct attendance
            </h3>

            <p className="mt-2 text-sm text-slate-600">
              Update attendance for{" "}
              <strong>{selectedAttendance.student_name}</strong> in{" "}
              <strong>{selectedAttendance.course_name}</strong>.
            </p>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="correct-attendance-status"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Status
                </label>

                <select
                  id="correct-attendance-status"
                  value={newStatus}
                  onChange={(event) =>
                    setNewStatus(event.target.value as AttendanceStatus)
                  }
                  disabled={correctMutation.isPending}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="leave">Leave</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="correct-attendance-remarks"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Remarks (optional)
                </label>

                <textarea
                  id="correct-attendance-remarks"
                  rows={3}
                  maxLength={500}
                  value={remarks}
                  onChange={(event) => setRemarks(event.target.value)}
                  disabled={correctMutation.isPending}
                  placeholder="Add remarks..."
                  className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {actionError}
              </div>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSelectedAttendance(null)}
                disabled={correctMutation.isPending}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleCorrection}
                disabled={correctMutation.isPending}
                className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {correctMutation.isPending
                  ? "Please wait..."
                  : "Save correction"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
