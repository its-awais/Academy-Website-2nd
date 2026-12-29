import { z } from "zod";

const email = z.string().trim().pipe(z.email("Enter a valid email address"));
export const passwordRules = [
  { label: "10 or more characters", test: (v: string) => v.length >= 10 },
  { label: "A letter", test: (v: string) => /[A-Za-z]/.test(v) },
  { label: "A number", test: (v: string) => /\d/.test(v) },
];
const newPassword = z.string().max(128, "Use at most 128 characters")
  .refine((v) => passwordRules.every((r) => r.test(v)), "Use 10+ characters with a letter and a number");
const matches = (v: { password: string; confirm: string }) => v.password === v.confirm;
const mismatch = { path: ["confirm"], message: "Passwords don’t match" };

export const publicLoginSchema = z.object({ email, password: z.string().min(1, "Enter your password") });
export const signupSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  email, password: newPassword, confirm: z.string(),
}).refine(matches, mismatch);
export const emailSchema = z.object({ email });
export const resetSchema = z.object({ password: newPassword, confirm: z.string() }).refine(matches, mismatch);
