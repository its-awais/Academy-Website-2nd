
import { useEffect, useState } from "react";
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
  full_name: z.string().trim()
    .min(2, "Student name must contain at least 2 characters")
    .max(120, "Student name cannot exceed 120 characters"),

  guardian_name: z.string().trim()
    .min(2, "Guardian name must contain at least 2 characters")
    .max(120, "Guardian name cannot exceed 120 characters"),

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

  phone: z.string().trim().regex(
    /^[0-9]{11}$/,
    "Phone number must contain exactly 11 digits",
  ),

  guardian_phone: z.string().trim().refine(
    (value) => value === "" || /^[0-9]{11}$/.test(value),
    "Guardian phone must contain exactly 11 digits",
  ),

  email: z.string().trim().refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    "Enter a valid email address",
  ),

  gender: z.enum(["", "male", "female", "other"]),

  date_of_birth: z.string(),

  admission_date: z.string(),

  address: z.string().max(
    5000,
    "Address cannot exceed 5000 characters",
  ),
});

type FormValues = z.infer<typeof schema>;
type StudentField = keyof FormValues;

interface Props {
  onClose: () => void;
  student?: Student;
}

const STUDENT_FIELDS = new Set<string>([
  "full_name",
  "guardian_name",
  "cnic",
  "roll_no",
  "phone",
  "guardian_phone",
  "email",
  "gender",
  "date_of_birth",
  "admission_date",
  "address",
]);

// Converts backend field names into frontend form field names.
function normalizeFieldName(value: unknown): StudentField | null {
  if (typeof value !== "string") return null;

  const normalized = value
    .toLowerCase()
    .replace(/\[\d+\]/g, "")
    .trim();

  const aliases: Record<string, StudentField> = {
    student_name: "full_name",
    name: "full_name",
    guardian: "guardian_name",
    father_name: "guardian_name",
    cnic_number: "cnic",
    roll_number: "roll_no",
    phone_number: "phone",
    guardian_phone_number: "guardian_phone",
    dob: "date_of_birth",
  };

  if (STUDENT_FIELDS.has(normalized)) {
    return normalized as StudentField;
  }

  return aliases[normalized] ?? null;
}

// Extracts field validation errors from common API response formats.
function extractFieldErrors(details: unknown): Partial<Record<StudentField, string>> {
  const result: Partial<Record<StudentField, string>> = {};

  const addError = (field: unknown, message: unknown) => {
    const normalizedField = normalizeFieldName(field);

    if (!normalizedField || typeof message !== "string" || !message.trim()) {
      return;
    }

    result[normalizedField] ??= message;
  };

  const visit = (value: unknown, path: string[] = []): void => {
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, path));
      return;
    }

    if (typeof value === "string") {
      const field = [...path].reverse().find(
        (part) => normalizeFieldName(part) !== null,
      );

      if (field) addError(field, value);
      return;
    }

    if (!value || typeof value !== "object") return;

    const item = value as Record<string, unknown>;

    // Standard FastAPI/Pydantic validation format:
    // { loc: ["body", "phone"], msg: "..." }
    if (Array.isArray(item.loc)) {
      const field = [...item.loc]
        .reverse()
        .find((part) => normalizeFieldName(part) !== null);

      addError(field, item.msg ?? item.message);
      return;
    }

    // Alternative format:
    // { field: "phone", message: "..." }
    if (item.field || item.field_name) {
      addError(
        item.field ?? item.field_name,
        item.message ?? item.msg ?? item.detail,
      );
      return;
    }

    // Supports objects such as:
    // { phone: "Invalid phone", cnic: ["Already exists"] }
    for (const [key, child] of Object.entries(item)) {
      if (["message", "msg", "detail", "code", "type"].includes(key)) {
        continue;
      }

      visit(child, [...path, key]);
    }
  };

  visit(details);

  return result;
}

// Provides useful messages for API and network failures.
function getErrorMessage(error: unknown, isEditing: boolean): string {
  const action = isEditing ? "update" : "register";

  if (!(error instanceof ApiError)) {
    if (error instanceof TypeError) {
      return "Unable to connect to the server. Check your internet connection and try again.";
    }

    return `Could not ${action} student. An unexpected error occurred.`;
  }

  switch (error.status) {
    case 400:
      return error.message || "Invalid information. Please check your entries.";

    case 401:
      return "Your session has expired. Please log in again.";

    case 403:
      return "You do not have permission to perform this action.";

    case 404:
      return "The requested student could not be found.";

    case 409:
      return error.message || "This record already exists. Check CNIC or roll number.";

    case 422:
      return error.message || "Some information is invalid. Please check the highlighted fields.";

    case 429:
      return "Too many requests. Please wait and try again.";

    case 500:
    case 502:
    case 503:
    case 504:
      return "The server encountered a problem. Please try again later.";

    default:
      return error.message || `Could not ${action} student. Please try again.`;
  }
}

export default function StudentForm({ onClose, student }: Props) {
  const create = useCreateStudent();
  const update = useUpdateStudent();

  const isEditing = Boolean(student);
  const isPending = create.isPending || update.isPending;

  const [generalError, setGeneralError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: "onChange",
    reValidateMode: "onChange",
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

  // Removes the previous general error when the user starts correcting the form.
  const clearGeneralError = () => {
    if (generalError) setGeneralError(null);
  };

  // Clears a server-side field error when that field is changed.
  const clearFieldError = (field: StudentField) => {
    clearErrors(field);
    clearGeneralError();
  };

  // Closes the form with Escape, unless a save request is running.
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) onClose();
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose, isPending]);

  // Handles API errors and attaches backend validation messages to fields.
  const handleApiError = (error: unknown) => {
    const message = getErrorMessage(error, isEditing);

    if (error instanceof ApiError) {
      const fieldErrors = extractFieldErrors(error.details);

      for (const [field, fieldMessage] of Object.entries(fieldErrors)) {
        if (fieldMessage) {
          setError(field as StudentField, {
            type: "server",
            message: fieldMessage,
          });
        }
      }

      if (Object.keys(fieldErrors).length > 0) {
        // Show a general message too when the backend returned a summary.
        setGeneralError(message);
        return;
      }
    }

    setGeneralError(message);
  };

  // Creates a student or updates the selected student's details.
  const onSubmit = async (values: FormValues) => {
    setGeneralError(null);
    clearErrors();

    const cnicDigits = values.cnic.replace(/\D/g, "");

    // CNIC is mandatory when registering a new student.
    if (!student && cnicDigits.length !== 13) {
      setError("cnic", {
        type: "required",
        message: "CNIC is required and must contain 13 digits",
      });
      return;
    }

    try {
      if (student) {
        const data: StudentUpdate = {
          full_name: values.full_name.trim(),
          guardian_name: values.guardian_name.trim(),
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
          full_name: values.full_name.trim(),
          guardian_name: values.guardian_name.trim(),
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
    } catch (error: unknown) {
      handleApiError(error);
    }
  };

  const cnicRegistration = register("cnic");
  const phoneRegistration = register("phone");
  const guardianPhoneRegistration = register("guardian_phone");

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
          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-6 p-6"
          >
            <div>
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-indigo-700">
                Personal Information
              </h3>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field
                  label="Student Full Name *"
                  placeholder="Enter student name"
                  {...register("full_name", {
                    onChange: () => clearFieldError("full_name"),
                  })}
                  error={errors.full_name?.message}
                />

                <Field
                  label="Father / Guardian Name *"
                  placeholder="Enter guardian name"
                  {...register("guardian_name", {
                    onChange: () => clearFieldError("guardian_name"),
                  })}
                  error={errors.guardian_name?.message}
                />

                <Field
                  label={isEditing ? "CNIC (leave blank to keep unchanged)" : "CNIC *"}
                  placeholder="XXXXX-XXXXXXX-X"
                  {...cnicRegistration}
                  onChange={(e) => {
                    const formatted = formatCnic(e.target.value);

                    clearFieldError("cnic");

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
                  {...register("roll_no", {
                    onChange: () => clearFieldError("roll_no"),
                  })}
                  error={errors.roll_no?.message}
                />

                <Field
                  label="Date of Birth"
                  type="date"
                  {...register("date_of_birth", {
                    onChange: () => clearFieldError("date_of_birth"),
                  })}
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
                    {...register("gender", {
                      onChange: () => clearFieldError("gender"),
                    })}
                    aria-invalid={Boolean(errors.gender)}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>

                  {errors.gender?.message && (
                    <p className="text-xs text-red-600" role="alert">
                      {errors.gender.message}
                    </p>
                  )}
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
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="03001234567"
                  {...phoneRegistration}
                  onChange={(e) => {
                    const digits = e.target.value
                      .replace(/[^0-9]/g, "")
                      .slice(0, 11);

                    clearFieldError("phone");

                    setValue("phone", digits, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  error={errors.phone?.message}
                />

                <Field
                  label="Guardian Phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="03001234567"
                  {...guardianPhoneRegistration}
                  onChange={(e) => {
                    const digits = e.target.value
                      .replace(/[^0-9]/g, "")
                      .slice(0, 11);

                    clearFieldError("guardian_phone");

                    setValue("guardian_phone", digits, {
                      shouldDirty: true,
                      shouldValidate: true,
                    });
                  }}
                  error={errors.guardian_phone?.message}
                />

                <Field
                  label="Email Address"
                  type="email"
                  placeholder="student@example.com"
                  {...register("email", {
                    onChange: () => clearFieldError("email"),
                  })}
                  error={errors.email?.message}
                />

                <Field
                  label="Admission Date"
                  type="date"
                  {...register("admission_date", {
                    onChange: () => clearFieldError("admission_date"),
                  })}
                  error={errors.admission_date?.message}
                />
              </div>

              <div className="mt-5">
                <TextAreaField
                  label="Home Address"
                  placeholder="Enter complete address..."
                  rows={3}
                  {...register("address", {
                    onChange: () => clearFieldError("address"),
                  })}
                  error={errors.address?.message}
                />
              </div>
            </div>

            {/* General API Error */}
            {generalError && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <p className="font-semibold">Unable to save student</p>
                <p className="mt-1">{generalError}</p>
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
