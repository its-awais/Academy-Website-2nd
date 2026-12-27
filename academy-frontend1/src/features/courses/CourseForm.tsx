
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, GraduationCap, BookPlus } from "lucide-react";

import { Field, TextAreaField } from "@/component/ui/field";
import { Button } from "@/component/ui/button";
import {
  useCreateCourse,
  useUpdateCourse,
} from "@/features/courses/api";
import { ApiError } from "@/lib/api";
import type { Course, CourseCreate, CourseUpdate } from "@/types/api";

// Validates course details before sending them to the API.
const schema = z.object({
  name: z.string().trim().min(2, "Enter course name").max(120),
  slug: z.string().trim().min(2, "Enter course slug").max(140)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  duration_months: z.string(),
  duration_label: z.string().trim().min(2, "Enter duration label").max(60),
  description: z.string().max(5000),
  sort_order: z.string(),
  is_active: z.boolean(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  onClose: () => void;
  course?: Course | null;
}

export default function CourseForm({ onClose, course }: Props) {
  const create = useCreateCourse();
  const update = useUpdateCourse();
  const isEditing = Boolean(course);
  const isPending = create.isPending || update.isPending;
  const mutationError = create.error || update.error;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: course?.name ?? "",
      slug: course?.slug ?? "",
      duration_months: course?.duration_months?.toString() ?? "",
      duration_label: course?.duration_label ?? "",
      description: course?.description ?? "",
      sort_order: course?.sort_order.toString() ?? "0",
      is_active: course?.is_active ?? true,
    },
  });

  // Closes the form when Escape is pressed, unless a request is running.
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isPending) onClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, isPending]);

  // Creates a new course or updates the selected course details.
  const onSubmit = async (values: FormValues) => {
    const data = {
      name: values.name,
      slug: values.slug,
      duration_months: values.duration_months
        ? Number(values.duration_months)
        : null,
      duration_label: values.duration_label,
      description: values.description,
      sort_order: Number(values.sort_order),
      is_active: values.is_active,
    };

    try {
      if (course) {
        const updateData: CourseUpdate & { id: string } = {
          id: course.id,
          ...data,
        };
        await update.mutateAsync(updateData);
      } else {
        const createData: CourseCreate = data;
        await create.mutateAsync(createData);
      }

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
          aria-labelledby="course-form-title"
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
                <h2 id="course-form-title" className="text-xl font-bold text-slate-900">
                  {isEditing ? "Edit Course" : "Create Course"}
                </h2>
                <p className="text-xs text-slate-500">
                  {isEditing
                    ? "Update course information."
                    : "Add a new course to your academy."}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              aria-label="Close course form"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={21} />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-6">
            <section>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-indigo-700">
                Course Information
              </h3>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Course Name *"
                  placeholder="Python Programming"
                  {...register("name")}
                  error={errors.name?.message}
                />

                <Field
                  label="Course Slug *"
                  placeholder="python-programming"
                  {...register("slug")}
                  error={errors.slug?.message}
                />

                <Field
                  label="Duration in Months"
                  type="number"
                  min="1"
                  max="120"
                  placeholder="6"
                  {...register("duration_months")}
                  error={errors.duration_months?.message}
                />

                <Field
                  label="Duration Label *"
                  placeholder="6 Months"
                  {...register("duration_label")}
                  error={errors.duration_label?.message}
                />
              </div>

              <div className="mt-5">
                <TextAreaField
                  label="Description"
                  placeholder="Describe what students will learn..."
                  rows={4}
                  {...register("description")}
                  error={errors.description?.message}
                />
              </div>
            </section>

            <section className="border-t border-slate-100 pt-5">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-indigo-700">
                Display Settings
              </h3>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Display Order"
                  type="number"
                  min="0"
                  {...register("sort_order")}
                  error={errors.sort_order?.message}
                />

                <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-medium text-slate-700">
                  <input
                    type="checkbox"
                    {...register("is_active")}
                    className="size-4 accent-indigo-600"
                  />
                  Course is active
                </label>
              </div>
            </section>

            {mutationError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {mutationError instanceof ApiError
                  ? mutationError.message
                  : "Could not save course. Please try again."}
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

              <Button type="submit" disabled={isPending} className="gap-2">
                <BookPlus size={17} />
                {isPending
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Create Course"}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
