
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  X,
  GraduationCap,
  UserRound,
  BookOpen,
  Search,
  Receipt,
} from "lucide-react";

import { Field } from "@/component/ui/field";
import { Button } from "@/component/ui/button";
import { useCreateEnrollment } from "@/features/enrollments/api";
import { useStudents } from "@/features/students/api";
import { useCourses } from "@/features/courses/api";
import { useDebounce } from "@/hooks/useDebounce";
import { ApiError } from "@/lib/api";
import type { Course, Student } from "@/types/api";

// Validates the student, course, and fixed-amount discount.
const schema = z.object({
  student_id: z.string().min(1, "Select a student"),
  course_id: z.string().min(1, "Select a course"),
  discount_amount: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a valid amount (maximum 2 decimal places)")
    .refine((value) => Number(value) >= 0, "Discount cannot be negative"),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  onClose: () => void;
}

// Formats a numeric amount as Pakistani rupees.
function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    minimumFractionDigits: 2,
  }).format(value);
}

export default function EnrollmentForm({ onClose }: Props) {
  const create = useCreateEnrollment();

  const [studentSearch, setStudentSearch] = useState("");
  const [courseSearch, setCourseSearch] = useState("");
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const debouncedStudentSearch = useDebounce(studentSearch);
  const debouncedCourseSearch = useDebounce(courseSearch);

  const studentsQuery = useStudents({
    page: 1,
    q: debouncedStudentSearch,
    is_active: true,
  });

  const coursesQuery = useCourses({
    page: 1,
    q: debouncedCourseSearch,
    is_active: true,
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      student_id: "",
      course_id: "",
      discount_amount: "0.00",
    },
  });

  const discountAmount = Number(watch("discount_amount") || 0);

  const courseFee = Number(selectedCourse?.standard_fee ?? 0);
  const admissionFee = Number(selectedCourse?.admission_fee ?? 0);
  const subtotal = courseFee + admissionFee;
  const totalAfterDiscount = Math.max(0, subtotal - discountAmount);

  const isDiscountTooHigh = discountAmount > subtotal;
  const hasValidCourseFee =
    selectedCourse !== null && selectedCourse.standard_fee !== null;

  const isPending = create.isPending;
  const mutationError = create.error;

  // Closes the form when Escape is pressed, unless a request is running.
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) onClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, isPending]);

  // Selects a student and updates the form value.
  const handleSelectStudent = (student: Student) => {
    setSelectedStudent(student);
    setValue("student_id", student.id, { shouldValidate: true });
    setStudentSearch("");
  };

  // Selects a course and updates the form value.
  const handleSelectCourse = (course: Course) => {
    if (course.standard_fee === null) return;

    setSelectedCourse(course);
    setValue("course_id", course.id, { shouldValidate: true });
    setCourseSearch("");
  };

  // Creates an enrollment after checking the discount against the fee.
  const onSubmit = async (values: FormValues) => {
    if (!hasValidCourseFee) return;

    if (Number(values.discount_amount) > subtotal) return;

    try {
      await create.mutateAsync({
        student_id: values.student_id,
        course_id: values.course_id,
        discount_amount: values.discount_amount,
      });

      onClose();
    } catch {
      // The API error is displayed below the form.
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isPending) onClose();
        }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="enrollment-form-title"
          initial={{ opacity: 0, y: 25, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white/95 px-6 py-5 backdrop-blur">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-100 p-3 text-indigo-700">
                <GraduationCap size={25} />
              </div>

              <div>
                <h2
                  id="enrollment-form-title"
                  className="text-xl font-bold text-slate-900"
                >
                  New Enrollment
                </h2>
                <p className="text-xs text-slate-500">
                  Enroll a student in an active course.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              aria-label="Close enrollment form"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={21} />
            </button>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-6">
            {/* Student selection */}
            <section>
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-indigo-700">
                <UserRound size={17} />
                Student Information
              </h3>

              <Field
                label="Search Active Students"
                placeholder="Search by student name or phone..."
                value={studentSearch}
                onChange={(event) => setStudentSearch(event.target.value)}
                disabled={isPending}
              />

              {!selectedStudent && (
                <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                  {studentsQuery.isFetching ? (
                    <p className="p-4 text-sm text-slate-500">
                      Searching students...
                    </p>
                  ) : studentsQuery.isError ? (
                    <p className="p-4 text-sm text-red-600">
                      Could not load students. Please try again.
                    </p>
                  ) : studentsQuery.data?.items.length ? (
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {studentsQuery.data.items.map((student) => (
                        <button
                          key={student.id}
                          type="button"
                          disabled={isPending}
                          onClick={() => handleSelectStudent(student)}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-indigo-50"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-800">
                              {student.full_name}
                            </span>
                            <span className="text-xs text-slate-500">
                              {student.phone}
                            </span>
                          </span>
                          <Search size={16} className="shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="p-4 text-sm text-slate-500">
                      No active students found.
                    </p>
                  )}
                </div>
              )}

              {selectedStudent && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedStudent.full_name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedStudent.phone}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      setSelectedStudent(null);
                      setValue("student_id", "", { shouldValidate: true });
                    }}
                    className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
                  >
                    Change
                  </button>
                </div>
              )}

              <input type="hidden" {...register("student_id")} />
              {errors.student_id && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {errors.student_id.message}
                </p>
              )}
            </section>

            {/* Course selection */}
            <section className="border-t border-slate-100 pt-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-indigo-700">
                <BookOpen size={17} />
                Course Selection
              </h3>

              <Field
                label="Search Active Courses"
                placeholder="Search by course name..."
                value={courseSearch}
                onChange={(event) => setCourseSearch(event.target.value)}
                disabled={isPending}
              />

              {!selectedCourse && (
                <div className="mt-2 overflow-hidden rounded-xl border border-slate-200">
                  {coursesQuery.isFetching ? (
                    <p className="p-4 text-sm text-slate-500">
                      Searching courses...
                    </p>
                  ) : coursesQuery.isError ? (
                    <p className="p-4 text-sm text-red-600">
                      Could not load courses. Please try again.
                    </p>
                  ) : coursesQuery.data?.items.length ? (
                    <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                      {coursesQuery.data.items.map((course) => {
                        const feeMissing = course.standard_fee === null;

                        return (
                          <button
                            key={course.id}
                            type="button"
                            disabled={isPending || feeMissing}
                            onClick={() => handleSelectCourse(course)}
                            className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-indigo-50 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-slate-800">
                                {course.name}
                              </span>
                              <span className="text-xs text-slate-500">
                                {feeMissing
                                  ? "Standard fee not configured"
                                  : `${course.duration_label} · ${formatCurrency(Number(course.standard_fee))}`}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs font-medium text-indigo-700">
                              {feeMissing ? "Unavailable" : "Select"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="p-4 text-sm text-slate-500">
                      No active courses found.
                    </p>
                  )}
                </div>
              )}

              {selectedCourse && (
                <div className="mt-3 flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedCourse.name}
                    </p>
                    <p className="text-xs text-slate-600">
                      {selectedCourse.duration_label}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      setSelectedCourse(null);
                      setValue("course_id", "", { shouldValidate: true });
                    }}
                    className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
                  >
                    Change
                  </button>
                </div>
              )}

              <input type="hidden" {...register("course_id")} />
              {errors.course_id && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {errors.course_id.message}
                </p>
              )}
            </section>

            {/* Fee calculation */}
            <section className="border-t border-slate-100 pt-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-indigo-700">
                <Receipt size={17} />
                Fee Summary
              </h3>

              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-slate-600">Course Fee</span>
                  <span className="font-semibold text-slate-800">
                    {formatCurrency(courseFee)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-slate-600">Admission Fee</span>
                  <span className="font-semibold text-slate-800">
                    {formatCurrency(admissionFee)}
                  </span>
                </div>

                <div className="flex justify-between gap-4 border-t border-slate-200 pt-3 text-sm">
                  <span className="font-medium text-slate-700">Subtotal</span>
                  <span className="font-semibold text-slate-800">
                    {formatCurrency(subtotal)}
                  </span>
                </div>

                <Field
                  label="Discount Amount (PKR)"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  disabled={isPending || !selectedCourse}
                  {...register("discount_amount")}
                  error={errors.discount_amount?.message}
                />

                {isDiscountTooHigh && (
                  <p role="alert" className="text-sm text-red-600">
                    Discount cannot exceed the total fees of{" "}
                    {formatCurrency(subtotal)}.
                  </p>
                )}

                <div className="flex justify-between gap-4 border-t border-slate-200 pt-3">
                  <span className="font-bold text-slate-900">
                    Final Payable Amount
                  </span>
                  <span className="text-lg font-bold text-indigo-700">
                    {formatCurrency(totalAfterDiscount)}
                  </span>
                </div>
              </div>

              <p className="mt-2 text-xs text-slate-500">
                This is a preview. The backend calculates and stores the
                final fee amounts when the enrollment is created.
              </p>
            </section>

            {mutationError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {mutationError instanceof ApiError
                  ? mutationError.message
                  : "Could not create enrollment. Please try again."}
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={onClose}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={
                  isPending ||
                  !selectedStudent ||
                  !hasValidCourseFee ||
                  isDiscountTooHigh
                }
                className="gap-2"
              >
                <GraduationCap size={17} />
                {isPending ? "Creating..." : "Create Enrollment"}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
