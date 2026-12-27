
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Search,
  Users,
  Phone,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  UserRound,
  ShieldCheck,
  ShieldOff,
  X,
  Plus,
  Pencil,
} from "lucide-react";

import StudentForm from "@/features/students/StudentsForm";
import { useAuth } from "@/features/auth/AuthContext";
import { ApiError } from "@/lib/api";
import { Button } from "@/component/ui/button";
import { Spinner } from "@/component/common/Spinner";
import {
  PAGE_SIZE,
  useSetStudentActive,
  useStudents,
} from "@/features/students/api";
import { useDebounce } from "@/hooks/useDebounce";
import type { Student } from "@/types/api";

type StatusFilter = "all" | "active" | "inactive";

// Formats an ISO date for display in the student table.
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));

// Creates initials from the student's full name.
const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

// Converts API errors into readable messages.
const getError = (error: unknown) =>
  error instanceof ApiError
    ? error.message
    : "Something went wrong. Please try again.";

export default function StudentsPage() {
  const { can } = useAuth();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [selected, setSelected] = useState<Student | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search.trim());

  const students = useStudents({
    page,
    q: debouncedSearch,
    is_active: filter === "all" ? undefined : filter === "active",
  });

  const statusMutation = useSetStudentActive();

  const total = students.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const canManageStatus = can("students:deactivate");
  const canEdit = can("students:update");

  // Changes the active status of the selected student.
  const changeStatus = async () => {
    if (!selected) return;

    setActionError(null);

    try {
      await statusMutation.mutateAsync({
        id: selected.id,
        active: !selected.is_active,
      });

      setSelected(null);
    } catch (error) {
      setActionError(getError(error));
    }
  };

  // Closes the student form and clears its editing state.
  const closeStudentForm = () => {
    setShowCreate(false);
    setEditingStudent(null);
  };

  const filters: { label: string; value: StatusFilter }[] = [
    { label: "All Students", value: "all" },
    { label: "Active", value: "active" },
    { label: "Inactive", value: "inactive" },
  ];

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-indigo-600">
            <Users size={17} />
            Academy Management
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Students
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Manage student records and keep everything organized.
          </p>
        </div>

        {/* Header Actions */}
        <div className="flex flex-wrap items-center gap-3">
          <motion.div
            whileHover={{ y: -3 }}
            className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50 px-5 py-3"
          >
            <div className="rounded-xl bg-white p-2.5 text-indigo-600 shadow-sm">
              <Users size={22} />
            </div>

            <div>
              <p className="text-xs font-medium text-indigo-600">
                Matching students
              </p>

              <p className="text-2xl font-bold text-indigo-950">
                {students.data ? total : "—"}
              </p>
            </div>
          </motion.div>

          {can("students:create") && (
            <motion.div whileHover={{ y: -3 }} whileTap={{ scale: 0.97 }}>
              <Button
                onClick={() => setShowCreate(true)}
                className="gap-2 rounded-xl px-5 py-3 shadow-lg shadow-indigo-200"
              >
                <Plus size={18} />
                Add Student
              </Button>
            </motion.div>
          )}
        </div>
      </motion.div>

      {/* Student Directory */}
      <motion.section
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        {/* Search and Filters */}
        <div className="border-b border-slate-100 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md">
              <Search
                size={19}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by student, guardian or phone..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-10 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  <X size={17} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filters.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setFilter(item.value);
                    setPage(1);
                  }}
                  className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition-all duration-200 ${
                    filter === item.value
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-200"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Error */}
        {actionError && (
          <div className="mx-5 mt-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {actionError}

            <button
              onClick={() => setActionError(null)}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {/* Loading */}
        {students.isLoading && <Spinner label="Loading students" />}

        {/* Fetch Error */}
        {students.isError && (
          <div className="p-10 text-center">
            <p className="text-sm text-red-600">
              {getError(students.error)}
            </p>

            <Button
              className="mt-4"
              onClick={() => students.refetch()}
            >
              <RefreshCw size={15} className="mr-2" />
              Try again
            </Button>
          </div>
        )}

        {/* Student Table */}
        {students.data && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Student</th>
                    <th className="px-5 py-4 font-semibold">Guardian</th>
                    <th className="px-5 py-4 font-semibold">Contact</th>
                    <th className="px-5 py-4 font-semibold">Admission</th>
                    <th className="px-5 py-4 font-semibold">Status</th>

                    {(canManageStatus || canEdit) && (
                      <th className="px-5 py-4 text-right font-semibold">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody>
                  <AnimatePresence mode="popLayout">
                    {students.data.items.map((student, index) => (
                      <motion.tr
                        key={student.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -15 }}
                        transition={{
                          duration: 0.2,
                          delay: index * 0.025,
                        }}
                        className="border-t border-slate-100 transition-colors hover:bg-indigo-50/40"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-100 to-violet-100 font-bold text-indigo-700">
                              {getInitials(student.full_name)}
                            </div>

                            <div>
                              <p className="font-semibold text-slate-800">
                                {student.full_name}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                {student.email || "No email provided"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-slate-600">
                            <UserRound size={15} className="text-slate-400" />
                            {student.guardian_name}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-slate-600">
                            <Phone size={15} className="text-slate-400" />
                            {student.phone}
                          </div>
                        </td>

                        <td className="px-5 py-4 text-slate-600">
                          <div className="flex items-center gap-2">
                            <CalendarDays size={15} className="text-slate-400" />
                            {formatDate(student.admission_date)}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                              student.is_active
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <span
                              className={`size-1.5 rounded-full ${
                                student.is_active
                                  ? "bg-emerald-500"
                                  : "bg-slate-400"
                              }`}
                            />

                            {student.is_active ? "Active" : "Inactive"}
                          </span>
                        </td>

                        {(canManageStatus || canEdit) && (
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => setEditingStudent(student)}
                                  title="Edit student"
                                  aria-label={`Edit ${student.full_name}`}
                                  className="rounded-lg p-2 text-indigo-600 transition hover:bg-indigo-50"
                                >
                                  <Pencil size={18} />
                                </button>
                              )}

                              {canManageStatus && (
                                <button
                                  type="button"
                                  onClick={() => setSelected(student)}
                                  className={`rounded-lg p-2 transition hover:scale-105 ${
                                    student.is_active
                                      ? "text-red-500 hover:bg-red-50"
                                      : "text-emerald-600 hover:bg-emerald-50"
                                  }`}
                                  title={
                                    student.is_active
                                      ? "Deactivate student"
                                      : "Reactivate student"
                                  }
                                  aria-label={
                                    student.is_active
                                      ? "Deactivate student"
                                      : "Reactivate student"
                                  }
                                >
                                  {student.is_active ? (
                                    <ShieldOff size={18} />
                                  ) : (
                                    <ShieldCheck size={18} />
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>

            {/* Empty State */}
            {students.data.items.length === 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="px-5 py-16 text-center"
              >
                <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-500">
                  <Users size={30} />
                </div>

                <h3 className="mt-5 text-lg font-bold text-slate-800">
                  No students found
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Try changing your search or status filter.
                </p>
              </motion.div>
            )}

            {/* Pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4">
              <p className="text-xs text-slate-500">
                Showing {students.data.items.length} of {total} students
              </p>

              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={page <= 1 || students.isFetching}
                  onClick={() => setPage((p) => p - 1)}
                  className="gap-1 px-3"
                >
                  <ChevronLeft size={16} />
                  Previous
                </Button>

                <span className="text-xs font-semibold text-slate-600">
                  {page} / {totalPages}
                </span>

                <Button
                  variant="outline"
                  disabled={page >= totalPages || students.isFetching}
                  onClick={() => setPage((p) => p + 1)}
                  className="gap-1 px-3"
                >
                  Next
                  <ChevronRight size={16} />
                </Button>
              </div>
            </div>
          </>
        )}
      </motion.section>

      {/* Deactivate / Reactivate Confirmation */}
      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            onClick={() =>
              !statusMutation.isPending && setSelected(null)
            }
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="status-dialog-title"
              initial={{ opacity: 0, scale: 0.94, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div
                  className={`rounded-xl p-3 ${
                    selected.is_active
                      ? "bg-red-50 text-red-600"
                      : "bg-emerald-50 text-emerald-600"
                  }`}
                >
                  {selected.is_active ? (
                    <ShieldOff size={24} />
                  ) : (
                    <ShieldCheck size={24} />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  disabled={statusMutation.isPending}
                  aria-label="Close dialog"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                >
                  <X size={19} />
                </button>
              </div>

              <h2
                id="status-dialog-title"
                className="mt-5 text-xl font-bold text-slate-900"
              >
                {selected.is_active
                  ? "Deactivate student?"
                  : "Reactivate student?"}
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                Are you sure you want to{" "}
                {selected.is_active ? "deactivate" : "reactivate"}{" "}
                <strong className="text-slate-800">
                  {selected.full_name}
                </strong>
                ?
              </p>

              <div className="mt-6 flex justify-end gap-3">
                <Button
                  variant="outline"
                  disabled={statusMutation.isPending}
                  onClick={() => setSelected(null)}
                >
                  Cancel
                </Button>

                <Button
                  variant={selected.is_active ? "danger" : "primary"}
                  disabled={statusMutation.isPending}
                  onClick={changeStatus}
                >
                  {statusMutation.isPending
                    ? "Saving..."
                    : selected.is_active
                      ? "Deactivate"
                      : "Reactivate"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Student Form */}
      {(showCreate || editingStudent) && (
        <StudentForm
          key={editingStudent?.id ?? "new-student"}
          student={editingStudent ?? undefined}
          onClose={closeStudentForm}
        />
      )}
    </div>
  );
}
