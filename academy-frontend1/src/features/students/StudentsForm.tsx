
import { useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, GraduationCap, UserPlus, Save } from "lucide-react";

import { Field, TextAreaField } from "@/component/ui/field";
import { Button } from "@/component/ui/button";
import {
  useCreateStudent,
  useUpdateStudent,
} from "@/features/students/api";
import { ApiError } from "@/lib/api";
import type {
  Student,
  StudentCreate,
  StudentUpdate,
} from "@/types/api";

// Formats 13 CNIC digits as XXXXX-XXXXXXX-X.
function formatCnic(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 13);

  if (digits.length <= 5) return digits;

  if (digits.length <= 12) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }

  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

const schema = z.object({
  full_name: z.string().trim().min(2, "Enter student name").max(120),

  guardian_name: z.string().trim().min(2, "Enter guardian name").max(120),

  cnic: z.string().refine(
    (value) => {
      if (!value.trim()) return true;

      const digits = value.replace(/\D/g, "");
      return /^\d{13}$/.test(digits) && /^[0-9-]+$/.test(value);
    },
    "Enter a valid 13-digit CNIC",
  ),

  roll_no: z.string().refine(
    (value) => !value.trim() || /^[A-Za-z0-9]{1,15}$/.test(value.trim()),
    "Roll number must contain 1-15 letters or numbers",
  ),

  phone: z.string().trim().min(7, "Enter a valid phone number").max(30),

  guardian_phone: z.string().max(30).refine(
    (v) => !v || v.trim().length >= 7,
    "Enter a valid guardian phone number",
  ),

  email: z.string().trim().refine(
    (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
    "Enter a valid email",
  ),

  gender: z.enum(["", "male", "female", "other"]),
  date_of_birth: z.string(),
  admission_date: z.string(),
  address: z.string().max(5000),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  onClose: () => void;
  student?: Student;
}

export default function StudentForm({ onClose, student }: Props) {
  const create = useCreateStudent();
  const update = useUpdateStudent();

  const isEditing = Boolean(student);
  const isPending = create.isPending || update.isPending;
  const mutationError = isEditing ? update.error : create.error;
  const hasError = isEditing ? update.isError : create.isError;

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: student?.full_name ?? "",
      guardian_name: student?.guardian_name ?? "",
      cnic: formatCnic(student?.cnic ?? ""),
      roll_no: student?.roll_no ?? "",
      phone: student?.phone ?? "",
      guardian_phone: student?.guardian_phone ?? "",
      email: student?.email ?? "",
      gender: student?.gender ?? "",
      date_of_birth: student?.date_of_birth ?? "",
      admission_date: student?.admission_date ?? "",
      address: student?.address ?? "",
    },
  });

  // Closes the form with Escape, unless a save request is running.
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, isPending]);

  // Creates a student or updates the selected student's details.
  const onSubmit = async (values: FormValues) => {
    const cnicDigits = values.cnic.replace(/\D/g, "");

    // CNIC is mandatory when registering a new student.
    if (!student && cnicDigits.length !== 13) {
      setError("cnic", {
        type: "required",
        message: "CNIC is required for new students",
      });
      return;
    }

    try {
      if (student) {
        const data: StudentUpdate = {
          full_name: values.full_name,
          guardian_name: values.guardian_name,
          phone: values.phone,
          roll_no: values.roll_no.trim() || null,
          guardian_phone: values.guardian_phone.trim() || null,
          email: values.email.trim() || null,
          gender: values.gender || null,
          date_of_birth: values.date_of_birth || null,
          admission_date: values.admission_date || undefined,
          address: values.address.trim() || null,

          // Only send CNIC when a value is provided.
          // This allows older students without CNIC to be edited.
          ...(cnicDigits && { cnic: cnicDigits }),
        };

        await update.mutateAsync({
          id: student.id,
          ...data,
        });
      } else {
        const data: StudentCreate = {
          full_name: values.full_name,
          guardian_name: values.guardian_name,
          cnic: cnicDigits,
          roll_no: values.roll_no.trim() || null,
          phone: values.phone,
          ...(values.guardian_phone.trim() && {
            guardian_phone: values.guardian_phone.trim(),
          }),
          ...(values.email.trim() && {
            email: values.email.trim(),
          }),
          ...(values.gender && {
            gender: values.gender as "male" | "female" | "other",
          }),
          ...(values.date_of_birth && {
            date_of_birth: values.date_of_birth,
          }),
          ...(values.admission_date && {
            admission_date: values.admission_date,
          }),
          ...(values.address.trim() && {
            address: values.address.trim(),
          }),
        };

        await create.mutateAsync(data);
      }

      onClose();
    } catch {
      // The mutation error is displayed below.
    }
  };

  const cnicRegistration = register("cnic");

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onMouseDown={(e) => {
          if (e.target === e.currentTarget && !isPending) onClose();
        }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-form-title"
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
                  id="student-form-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {isEditing ? "Edit Student" : "Register Student"}
                </h2>

                <p className="text-xs text-slate-500">
                  {isEditing
                    ? "Update this student's information."
                    : "Add a new student to your academy."}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isPending}
              onClick={onClose}
              aria-label="Close student form"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={21} />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 p-6">
            <div>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-indigo-700">
                Personal Information
              </h3>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Student Full Name *"
                  placeholder="Enter student name"
                  {...register("full_name")}
                  error={errors.full_name?.message}
                />

                <Field
                  label="Father / Guardian Name *"
                  placeholder="Enter guardian name"
                  {...register("guardian_name")}
                  error={errors.guardian_name?.message}
                />

                <Field
                  label={isEditing ? "CNIC (leave blank to keep unchanged)" : "CNIC *"}
                  placeholder="XXXXX-XXXXXXX-X"
                  {...cnicRegistration}
                  onChange={(e) => {
                    const formatted = formatCnic(e.target.value);

                    setValue("cnic", formatted, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  error={errors.cnic?.message}
                />

                <Field
                  label="Roll Number"
                  placeholder="e.g. FA23CS001"
                  maxLength={15}
                  {...register("roll_no")}
                  error={errors.roll_no?.message}
                />

                <Field
                  label="Date of Birth"
                  type="date"
                  {...register("date_of_birth")}
                  error={errors.date_of_birth?.message}
                />

                <div className="grid gap-1.5">
                  <label
                    htmlFor="student-gender"
                    className="text-sm font-medium text-slate-700"
                  >
                    Gender
                  </label>

                  <select
                    id="student-gender"
                    {...register("gender")}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-5">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-indigo-700">
                Contact Information
              </h3>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Phone Number *"
                  placeholder="03XXXXXXXXX"
                  {...register("phone")}
                  error={errors.phone?.message}
                />

                <Field
                  label="Guardian Phone"
                  placeholder="Guardian contact number"
                  {...register("guardian_phone")}
                  error={errors.guardian_phone?.message}
                />

                <Field
                  label="Email Address"
                  type="email"
                  placeholder="student@example.com"
                  {...register("email")}
                  error={errors.email?.message}
                />

                <Field
                  label="Admission Date"
                  type="date"
                  {...register("admission_date")}
                  error={errors.admission_date?.message}
                />
              </div>

              <div className="mt-5">
                <TextAreaField
                  label="Home Address"
                  placeholder="Enter complete address..."
                  rows={3}
                  {...register("address")}
                  error={errors.address?.message}
                />
              </div>
            </div>

            {/* API Error */}
            {hasError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {mutationError instanceof ApiError
                  ? mutationError.message
                  : `Could not ${isEditing ? "update" : "register"} student. Please try again.`}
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
                disabled={isPending}
                className="gap-2"
              >
                {isEditing ? <Save size={17} /> : <UserPlus size={17} />}

                {isPending
                  ? "Saving..."
                  : isEditing
                    ? "Save Changes"
                    : "Register Student"}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
