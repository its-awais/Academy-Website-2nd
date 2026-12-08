import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
  { variants: { variant: {
      primary: "bg-indigo-700 text-white hover:bg-indigo-800",
      outline: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-100",
      danger: "bg-red-600 text-white hover:bg-red-700",
    } }, defaultVariants: { variant: "primary" } },
);

export function Button({ className, variant, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>) {
  return <button className={cn(button({ variant }), className)} {...props} />;
}
