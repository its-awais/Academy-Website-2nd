
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Edit3,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  Users,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { useAuth } from "@/features/auth/AuthContext";
import { ApiError } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import type { Course } from "@/types/api";

import {
  PAGE_SIZE,
  useCourses,
  useSetCourseActive,
} from "./api";
import CourseForm from "./CourseForm";
import CourseFeesForm from "./CourseFeesForm";

// Describes the available course status filters.
type StatusFilter = "all" | "active" | "inactive";

// Formats a course fee as Pakistani Rupees.
function formatFee(value: string | null): string {
  if (value === null) return "Not set";

  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

// Extracts a readable message from an API error.
function getError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Displays the administration page for managing courses.
export default function CoursesPage() {
  const { can } = useAuth();
  const navigate = useNavigate();

  const canCreate = can("courses:create");
  const canManage = can("courses:manage");
  const canManageFees = can("course_fees:manage");
  const canViewEnrollments = can("enrollments:view");

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [feesCourse, setFeesCourse] = useState<Course | null>(null);
  const [statusCourse, setStatusCourse] = useState<Course | null>(null);
  const [actionError, setActionError] = useState("");

  const debouncedSearch = useDebounce(search.trim());

  const activeFilter =
    filter === "all" ? undefined : filter === "active";

  const coursesQuery = useCourses({
    page,
    q: debouncedSearch,
    is_active: activeFilter,
  });

  const statusMutation = useSetCourseActive();

  const courses = coursesQuery.data?.items ?? [];
  const total = coursesQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const activeCount = courses.filter((course) => course.is_active).length;
  const inactiveCount = courses.length - activeCount;

  // Changes a course's active status.
  async function changeStatus() {
    if (!statusCourse) return;

    setActionError("");

    try {
      await statusMutation.mutateAsync({
        id: statusCourse.id,
        active: !statusCourse.is_active,
      });

      setStatusCourse(null);
    } catch (error) {
      setActionError(getError(error));
    }
  }

  // Opens the create course form.
  function openCreateForm() {
    setSelectedCourse(null);
    setShowCreate(true);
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
            Courses
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your academy courses, durations, and fees.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <Plus size={18} />
            Add course
          </button>
        )}
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Total courses
            </p>
            <BookOpen className="text-indigo-600" size={21} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">{total}</p>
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
            Currently active courses
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-slate-500">
              Inactive on this page
            </p>
            <Activity className="text-amber-600" size={21} />
          </div>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {inactiveCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Currently inactive courses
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
              placeholder="Search courses by name or slug..."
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
                ["all", "All courses"],
                ["active", "Active"],
                ["inactive", "Inactive"],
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
      {actionError && (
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

      {/* Courses table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">Course directory</h2>
          <p className="text-xs text-slate-500">
            {total} course{total === 1 ? "" : "s"} found
          </p>
        </div>

        {coursesQuery.isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          </div>
        ) : coursesQuery.isError ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <p className="font-semibold text-slate-900">
              Could not load courses
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {getError(coursesQuery.error)}
            </p>
            <button
              type="button"
              onClick={() => coursesQuery.refetch()}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : courses.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="rounded-full bg-slate-100 p-4">
              <BookOpen size={25} className="text-slate-400" />
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">
              No courses found
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {search || filter !== "all"
                ? "Try changing your search or status filter."
                : "Start by adding your first course to the academy."}
            </p>

            {canCreate && !search && filter === "all" && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus size={17} />
                Add course
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Course</th>
                    <th className="px-5 py-3 font-semibold">Duration</th>
                    <th className="px-5 py-3 font-semibold">Active students</th>
                    <th className="px-5 py-3 font-semibold">Course fee</th>
                    <th className="px-5 py-3 font-semibold">Admission fee</th>
                    <th className="px-5 py-3 font-semibold">Status</th>

                    {canManage && (
                      <th className="px-5 py-3 text-right font-semibold">
                        Actions
                      </th>
                    )}

                    {canViewEnrollments && (
                      <th className="px-5 py-3 text-right font-semibold">
                        Students
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {courses.map((course) => (
                    <tr
                      key={course.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">
                          {course.name}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          {course.slug}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {course.duration_label}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {course.active_student_count}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {formatFee(course.standard_fee)}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {formatFee(course.admission_fee)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            course.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              course.is_active
                                ? "bg-emerald-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {course.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {canManage && (
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCourse(course);
                                setShowCreate(true);
                              }}
                              title="Edit course"
                              aria-label={`Edit ${course.name}`}
                              className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                            >
                              <Edit3 size={16} />
                            </button>

                            {canManageFees && (
                              <button
                                type="button"
                                onClick={() => setFeesCourse(course)}
                                title="Manage fees"
                                aria-label={`Manage fees for ${course.name}`}
                                className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                              >
                                <CircleDollarSign size={16} />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setActionError("");
                                setStatusCourse(course);
                              }}
                              title={
                                course.is_active
                                  ? "Deactivate course"
                                  : "Activate course"
                              }
                              aria-label={`${course.is_active ? "Deactivate" : "Activate"} ${course.name}`}
                              className="cursor-pointer rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:border-amber-200 hover:bg-amber-50 hover:text-amber-700"
                            >
                              {course.is_active ? (
                                <ShieldOff size={16} />
                              ) : (
                                <ShieldCheck size={16} />
                              )}
                            </button>
                          </div>
                        </td>
                      )}

                      {canViewEnrollments && (
                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/app/courses/${course.id}/students`)
                            }
                            title={`View students in ${course.name}`}
                            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 transition hover:border-indigo-300 hover:bg-indigo-100"
                          >
                            <Users size={16} />
                            View students
                          </button>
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
                  disabled={page <= 1 || coursesQuery.isFetching}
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
                  disabled={page >= totalPages || coursesQuery.isFetching}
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

      {/* Create and edit course modal */}
      <AnimatePresence>
        {showCreate && (
          <CourseForm
            course={selectedCourse ?? undefined}
            onClose={() => {
              setShowCreate(false);
              setSelectedCourse(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* Course fee management modal */}
      <AnimatePresence>
        {feesCourse && (
          <CourseFeesForm
            course={feesCourse}
            onClose={() => setFeesCourse(null)}
          />
        )}
      </AnimatePresence>

      {/* Activate/deactivate confirmation */}
      <AnimatePresence>
        {statusCourse && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) {
                setStatusCourse(null);
              }
            }}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="course-status-title"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            >
              <div className="flex items-start justify-between">
                <div className="rounded-xl bg-amber-50 p-3 text-amber-700">
                  {statusCourse.is_active ? (
                    <ShieldOff size={22} />
                  ) : (
                    <ShieldCheck size={22} />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStatusCourse(null)}
                  disabled={statusMutation.isPending}
                  aria-label="Close confirmation"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={19} />
                </button>
              </div>

              <h3
                id="course-status-title"
                className="mt-4 text-lg font-bold text-slate-900"
              >
                {statusCourse.is_active
                  ? "Deactivate this course?"
                  : "Activate this course?"}
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                {statusCourse.is_active
                  ? `You are about to deactivate "${statusCourse.name}". Students will no longer be able to enroll in this course while it is inactive.`
                  : `You are about to activate "${statusCourse.name}". It will become available for enrollment again.`}
              </p>

              {actionError && (
                <p role="alert" className="mt-3 text-sm text-red-600">
                  {actionError}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setStatusCourse(null)}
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
                    : statusCourse.is_active
                      ? "Deactivate course"
                      : "Activate course"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
