
import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Wallet, Save } from "lucide-react";

import { Field } from "@/component/ui/field";
import { Button } from "@/component/ui/button";
import { useUpdateCourseFees } from "@/features/courses/api";
import { ApiError } from "@/lib/api";
import type { Course } from "@/types/api";

// Validates course fee values as non-negative amounts.
const schema = z.object({
  standard_fee: z.string().refine(
    (value) =>
      value.trim() === "" ||
      (Number.isFinite(Number(value)) && Number(value) >= 0),
    "Enter a valid non-negative standard fee"
  ),
  admission_fee: z.string().refine(
    (value) =>
      value.trim() !== "" &&
      Number.isFinite(Number(value)) &&
      Number(value) >= 0,
    "Enter a valid non-negative admission fee"
  ),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  course: Course;
  onClose: () => void;
}

export default function CourseFeesForm({ course, onClose }: Props) {
  const updateFees = useUpdateCourseFees();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      standard_fee: course.standard_fee ?? "",
      admission_fee: course.admission_fee ?? "0",
    },
  });

  // Closes the fee editor when Escape is pressed, unless saving is in progress.
  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !updateFees.isPending) onClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, updateFees.isPending]);

  // Saves the updated course fees through the dedicated fee endpoint.
  const onSubmit = async (values: FormValues) => {
    try {
      await updateFees.mutateAsync({
        id: course.id,
        standard_fee: values.standard_fee.trim()
          ? values.standard_fee.trim()
          : null,
        admission_fee: values.admission_fee.trim(),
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
          if (
            event.target === event.currentTarget &&
            !updateFees.isPending
          ) {
            onClose();
          }
        }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="course-fees-title"
          initial={{ opacity: 0, y: 25, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-emerald-100 p-3 text-emerald-700">
                <Wallet size={24} />
              </div>

              <div>
                <h2
                  id="course-fees-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Manage Course Fees
                </h2>
                <p className="text-xs text-slate-500">
                  {course.name}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={updateFees.isPending}
              onClick={onClose}
              aria-label="Close fee editor"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={21} />
            </button>
          </div>

          {/* Fee Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 p-6">
            <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Selected Course
              </p>
              <p className="mt-1 font-bold text-indigo-950">
                {course.name}
              </p>
            </div>

            <Field
              label="Standard Course Fee"
              type="number"
              min="0"
              step="0.01"
              placeholder="Enter standard fee"
              {...register("standard_fee")}
              error={errors.standard_fee?.message}
            />

            <p className="-mt-3 text-xs text-slate-500">
              Leave blank if the course fee has not been configured.
            </p>

            <Field
              label="One-Time Admission Fee *"
              type="number"
              min="0"
              step="0.01"
              placeholder="Enter admission fee"
              {...register("admission_fee")}
              error={errors.admission_fee?.message}
            />

            {updateFees.isError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {updateFees.error instanceof ApiError
                  ? updateFees.error.message
                  : "Could not update course fees. Please try again."}
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
              <Button
                type="button"
                variant="outline"
                disabled={updateFees.isPending}
                onClick={onClose}
              >
                Cancel
              </Button>

              <Button
                type="submit"
                disabled={updateFees.isPending}
                className="gap-2"
              >
                <Save size={17} />
                {updateFees.isPending ? "Saving..." : "Save Fees"}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
