import { z } from "zod";

// Mirrors the backend rule (the backend is still the authority).
export const passwordRule = z.string()
  .min(10, "Use at least 10 characters").max(128, "Use at most 128 characters")
  .regex(/[A-Za-z]/, "Include at least one letter").regex(/\d/, "Include at least one number");

export const loginSchema = z.object({
  email: z.string().min(1, "Enter your email").email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginValues = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, "Enter your current password"),
  new_password: passwordRule,
  confirm: z.string(),
}).refine((v) => v.new_password === v.confirm, { path: ["confirm"], message: "Passwords do not match" });
export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
