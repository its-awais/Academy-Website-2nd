import { forwardRef, useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string };

const PasswordInput = forwardRef<HTMLInputElement, Props>(({ label, error, ...props }, ref) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">{label}</label>
      <div className="relative">
        <input ref={ref} id={id} {...props} type={visible ? "text" : "password"}
          aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined}
          className={cn("w-full rounded-md border border-slate-300 bg-white py-2 pl-3 pr-11 text-sm", error && "border-red-500")} />
        <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 hover:text-slate-800">
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {error && <p id={`${id}-err`} role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  );
});
PasswordInput.displayName = "PasswordInput";
export default PasswordInput;
