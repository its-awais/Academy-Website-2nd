import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> { label: string; error?: string }

export const Field = forwardRef<HTMLInputElement, FieldProps>(({ label, error, id, className, ...props }, ref) => {
  const fid = id ?? props.name;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={fid} className="text-sm font-medium text-slate-700">{label}</label>
      <input ref={ref} id={fid} aria-invalid={!!error} aria-describedby={error ? `${fid}-err` : undefined}
        className={cn("rounded-md border border-slate-300 bg-white px-3 py-2 text-sm", error && "border-red-500", className)} {...props} />
      {error && <p id={`${fid}-err`} role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
});
Field.displayName = "Field";

interface AreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> { label: string; error?: string }

export const TextAreaField = forwardRef<HTMLTextAreaElement, AreaProps>(({ label, error, id, className, ...props }, ref) => {
  const fid = id ?? props.name;
  return (
    <div className="grid gap-1.5">
      <label htmlFor={fid} className="text-sm font-medium text-slate-700">{label}</label>
      <textarea ref={ref} id={fid} rows={5} aria-invalid={!!error}
        className={cn("rounded-md border border-slate-300 bg-white px-3 py-2 text-sm", error && "border-red-500", className)} {...props} />
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
});
TextAreaField.displayName = "TextAreaField";
