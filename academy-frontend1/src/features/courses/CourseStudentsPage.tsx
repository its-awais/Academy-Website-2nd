
import { useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Users,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

import { ApiError } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";

import { PAGE_SIZE, useCourseStudents } from "./api";

// Describes the enrollment status filter.
type StatusFilter = "active" | "completed" | "cancelled";

// Formats monetary values as Pakistani Rupees.
function formatFee(value: string): string {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

// Formats enrollment dates for display.
function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-PK", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

// Extracts a readable message from an API error.
function getError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

// Displays students enrolled in a selected course.
export default function CourseStudentsPage() {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<StatusFilter>("active");

  const debouncedSearch = useDebounce(search.trim());

  const studentsQuery = useCourseStudents({
    courseId: courseId ?? "",
    page,
    q: debouncedSearch,
    status,
  });

  const students = studentsQuery.data?.items ?? [];
  const total = studentsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Changes the search query and resets pagination.
  function handleSearch(value: string) {
    setSearch(value);
    setPage(1);
  }

  // Changes the enrollment status and resets pagination.
  function handleStatus(value: StatusFilter) {
    setStatus(value);
    setPage(1);
  }

  return (
    <div className="space-y-6">
      {/* Page heading */}
      <div>
        <button
          type="button"
          onClick={() => navigate("/app/courses")}
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
        >
          <ArrowLeft size={17} />
          Back to courses
        </button>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
            <Users size={24} />
          </div>

          <div>
            <p className="text-sm font-medium text-indigo-600">
              Course management
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Course students
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View enrollment and payment details for this course.
            </p>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-sm font-medium text-slate-500">
          Matching enrollments
        </p>
        <p className="mt-2 text-3xl font-bold text-slate-900">{total}</p>
        <p className="mt-1 text-xs text-slate-500">
          Based on your current search and status filter
        </p>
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
              placeholder="Search students by name, roll number, or phone..."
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

          <div className="flex items-center gap-2">
            <label
              htmlFor="enrollment-status"
              className="text-sm font-medium text-slate-600"
            >
              Enrollment:
            </label>

            <select
              id="enrollment-status"
              value={status}
              onChange={(event) =>
                handleStatus(event.target.value as StatusFilter)
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Students table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-1 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-semibold text-slate-900">
            Enrolled students
          </h2>

          <p className="text-xs text-slate-500">
            {total} student{total === 1 ? "" : "s"} found
          </p>
        </div>

        {studentsQuery.isLoading ? (
          <div className="flex min-h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          </div>
        ) : studentsQuery.isError ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <p className="font-semibold text-slate-900">
              Could not load students
            </p>

            <p className="mt-1 text-sm text-slate-500">
              {getError(studentsQuery.error)}
            </p>

            <button
              type="button"
              onClick={() => studentsQuery.refetch()}
              className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              Try again
            </button>
          </div>
        ) : students.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="rounded-full bg-slate-100 p-4">
              <Users size={25} className="text-slate-400" />
            </div>

            <h3 className="mt-4 font-semibold text-slate-900">
              No students found
            </h3>

            <p className="mt-1 max-w-sm text-sm text-slate-500">
              {search || status !== "active"
                ? "Try changing your search or enrollment status filter."
                : "There are currently no active students enrolled in this course."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Student</th>
                    <th className="px-5 py-3 font-semibold">Phone</th>
                    <th className="px-5 py-3 font-semibold">Enrolled on</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Total fee</th>
                    <th className="px-5 py-3 font-semibold">Paid</th>
                    <th className="px-5 py-3 font-semibold">Balance</th>
                    <th className="px-5 py-3 font-semibold">Payment status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => (
                    <tr
                      key={student.enrollment_id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-slate-900">
                          {student.student_name}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          Roll no: {student.roll_no || "Not assigned"}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {student.phone}
                      </td>

                      <td className="px-5 py-4 text-slate-600">
                        {formatDate(student.enrollment_date)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            student.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : student.status === "completed"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {student.status}
                        </span>
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {formatFee(student.total_fee)}
                      </td>

                      <td className="px-5 py-4 font-medium text-emerald-700">
                        {formatFee(student.amount_paid)}
                      </td>

                      <td className="px-5 py-4 font-medium text-slate-700">
                        {formatFee(student.balance)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            student.payment_status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : student.payment_status === "partially_paid"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-red-50 text-red-700"
                          }`}
                        >
                          {student.payment_status.replace("_", " ")}
                        </span>
                      </td>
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
                  disabled={page <= 1 || studentsQuery.isFetching}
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
                  disabled={page >= totalPages || studentsQuery.isFetching}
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
    </div>
  );
}
