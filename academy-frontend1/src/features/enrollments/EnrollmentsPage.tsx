
import { useState } from "react";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock3,
  Plus,
  RefreshCw,
  Search,
  UserRound,
  X,  
  XCircle,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { useAuth } from "@/features/auth/AuthContext";
import { ApiError } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import type { Enrollment, EnrollmentStatus } from "@/types/api";

import {
  PAGE_SIZE,
  useEnrollments,
  useUpdateEnrollmentStatus,
} from "./api";
import EnrollmentForm from "./EnrollmentsForm";

// Describes the available enrollment status filters.
type StatusFilter = "all" | EnrollmentStatus;

// Formats an enrollment fee as Pakistani Rupees.
function formatFee(value: string): string {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

// Formats the enrollment date for display.
function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

// Extracts a readable message from an API error.
function getError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Returns the visual style for an enrollment status.
function getStatusStyle(status: EnrollmentStatus): string {
  switch (status) {
    case "active":
      return "bg-emerald-50 text-emerald-700";
    case "completed":
      return "bg-blue-50 text-blue-700";
    case "cancelled":
      return "bg-red-50 text-red-700";
  }
}

// Displays the administration page for managing enrollments.
export default function EnrollmentsPage() {
  const { can } = useAuth();

  const canManage = can("enrollments:manage");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<StatusFilter>("all");

  const [showCreate, setShowCreate] = useState(false);
  const [statusEnrollment, setStatusEnrollment] =
    useState<Enrollment | null>(null);
  const [nextStatus, setNextStatus] =
    useState<EnrollmentStatus>("completed");
  const [actionError, setActionError] = useState("");

  const debouncedSearch = useDebounce(search.trim());

  const enrollmentsQuery = useEnrollments({
    page,
    q: debouncedSearch,
    status: filter === "all" ? undefined : filter,
  });

  const statusMutation = useUpdateEnrollmentStatus();

  const enrollments = enrollmentsQuery.data?.items ?? [];
  const total = enrollmentsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Counts statuses within the currently displayed page.
  const activeCount = enrollments.filter(
    (enrollment) => enrollment.status === "active"
  ).length;

  // Counts completed enrollments within the current page.
  const completedCount = enrollments.filter(
    (enrollment) => enrollment.status === "completed"
  ).length;

  // Counts cancelled enrollments within the current page.
  const cancelledCount = enrollments.filter(
    (enrollment) => enrollment.status === "cancelled"
  ).length;

  // Changes an enrollment's status.
  async function changeStatus() {
    if (!statusEnrollment) return;

    setActionError("");

    try {
      await statusMutation.mutateAsync({
        id: statusEnrollment.id,
        status: nextStatus,
      });

      setStatusEnrollment(null);
    } catch (error) {
      setActionError(getError(error));
    }
  }

  // Opens the status dialog with a valid initial status.
  function openStatusDialog(enrollment: Enrollment) {
    setActionError("");
    setStatusEnrollment(enrollment);

    setNextStatus(
      enrollment.status === "active" ? "completed" : "active"
    );
  }

  // Changes the search query and resets pagination.
  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  // Changes the status filter and resets pagination.
  function handleFilter(value: StatusFilter) {
    setFilter(value);
    setPage(1);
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
            Enrollments
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage student course enrollments and their status.
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus size={18} />
            Add enrollment
          </button>
        )}
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Total enrollments
            </p>
            <ClipboardList className="text-indigo-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {total}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Matching your current filters
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Active on this page
            </p>
            <CheckCircle2 className="text-emerald-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {activeCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Currently active enrollments
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Completed on this page
            </p>
            <Clock3 className="text-blue-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {completedCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Successfully completed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Cancelled on this page
            </p>
            <Activity className="text-red-600" size={21} />
          </div>

          <p className="mt-3 text-3xl font-bold text-slate-900">
            {cancelledCount}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Cancelled enrollments
          </p>
        </div>
      </div>

      {/* Search and filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-md">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />

            <input
              type="search"
              value={search}
              onChange={(event) => handleSearch(event.target.value)}
              placeholder="Search student or course..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            />

            {search && (
              <button
                type="button"
                onClick={() => handleSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ["all", "All"],
                ["active", "Active"],
                ["completed", "Completed"],
                ["cancelled", "Cancelled"],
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
      {actionError && !statusEnrollment && (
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

      {/* Enrollments table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">
            Enrollment directory
          </h2>

          <p className="text-xs text-slate-500">
            {total} enrollment{total === 1 ? "" : "s"} found
          </p>
        </div>

        {enrollmentsQuery.isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          </div>
        ) : enrollmentsQuery.isError ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <p className="font-semibold text-slate-900">
              Could not load enrollments
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {getError(enrollmentsQuery.error)}
            </p>

            <button
              type="button"
              onClick={() => enrollmentsQuery.refetch()}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : enrollments.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="rounded-full bg-slate-100 p-4">
              <BookOpen size={25} className="text-slate-400" />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              No enrollments found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {search || filter !== "all"
                ? "Try changing your search or status filter."
                : "Start by enrolling your first student in a course."}
            </p>

            {canManage && !search && filter === "all" && (
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus size={17} />
                Add enrollment
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1150px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Course</th>
                    <th className="px-5 py-3 font-semibold">Enrolled</th>
                    <th className="px-5 py-3 font-semibold">Course fee</th>
                    <th className="px-5 py-3 font-semibold">Admission fee</th>
                    <th className="px-5 py-3 font-semibold">Discount</th>
                    <th className="px-5 py-3 font-semibold">Total fee</th>
                    <th className="px-5 py-3 font-semibold">Status</th>

                    {canManage && (
                      <th className="px-5 py-3 text-right font-semibold">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {enrollments.map((enrollment) => (
                    <tr
                      key={enrollment.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <div className="rounded-lg bg-indigo-50 p-2 text-indigo-600">
                            <UserRound size={16} />
                          </div>

                          <span className="font-semibold text-slate-900">
                            {enrollment.student_name}
                          </span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-800">
                          {enrollment.course_name}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatDate(enrollment.enrollment_date)}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {formatFee(enrollment.course_fee)}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {formatFee(enrollment.admission_fee)}
                      </td>

                      <td className="px-5 py-4 font-medium text-amber-700">
                        {formatFee(enrollment.discount_amount)}
                      </td>

                      <td className="px-5 py-4 font-bold text-slate-900">
                        {formatFee(enrollment.total_fee)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${getStatusStyle(enrollment.status)}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {enrollment.status.charAt(0).toUpperCase() +
                            enrollment.status.slice(1)}
                        </span>
                      </td>

                      {canManage && (
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => openStatusDialog(enrollment)}
                              title="Change enrollment status"
                              aria-label={`Change status for ${enrollment.student_name}`}
                              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              <RefreshCw size={16} />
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
                  disabled={page <= 1 || enrollmentsQuery.isFetching}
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
                    page >= totalPages || enrollmentsQuery.isFetching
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

      {/* Create enrollment modal */}
      <AnimatePresence>
        {showCreate && (
          <EnrollmentForm
            onClose={() => setShowCreate(false)}
          />
        )}
      </AnimatePresence>

      {/* Change enrollment status confirmation */}
      <AnimatePresence>
        {statusEnrollment && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(event) => {
              if (
                event.target === event.currentTarget &&
                !statusMutation.isPending
              ) {
                setStatusEnrollment(null);
              }
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="enrollment-status-title"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-indigo-50 p-3 text-indigo-700">
                  <RefreshCw size={22} />
                </div>

                <button
                  type="button"
                  onClick={() => setStatusEnrollment(null)}
                  disabled={statusMutation.isPending}
                  aria-label="Close confirmation"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={19} />
                </button>
              </div>

              <h3
                id="enrollment-status-title"
                className="mt-4 text-lg font-bold text-slate-900"
              >
                Change enrollment status?
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Update the enrollment status for{" "}
                <strong>{statusEnrollment.student_name}</strong> in{" "}
                <strong>{statusEnrollment.course_name}</strong>.
              </p>

              <div className="mt-5">
                <label
                  htmlFor="next-enrollment-status"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  New status
                </label>

                <select
                  id="next-enrollment-status"
                  value={nextStatus}
                  disabled={statusMutation.isPending}
                  onChange={(event) =>
                    setNextStatus(event.target.value as EnrollmentStatus)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  {(
                    ["active", "completed", "cancelled"] as const
                  )
                    .filter(
                      (status) => status !== statusEnrollment.status
                    )
                    .map((status) => (
                      <option key={status} value={status}>
                        {status.charAt(0).toUpperCase() +
                          status.slice(1)}
                      </option>
                    ))}
                </select>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                  <XCircle size={17} className="mt-0.5 shrink-0" />
                  {actionError}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setStatusEnrollment(null)}
                  disabled={statusMutation.isPending}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={changeStatus}
                  disabled={statusMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {statusMutation.isPending
                    ? "Please wait..."
                    : "Update status"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
