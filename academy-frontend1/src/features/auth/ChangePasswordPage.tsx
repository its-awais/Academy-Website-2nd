import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useNavigate } from "react-router-dom";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/AuthContext";
import { changePasswordSchema, type ChangePasswordValues } from "@/features/auth/schemas";
import { Button } from "@/component/ui/button";
import { Field } from "@/component/ui/field";

export default function ChangePasswordPage() {
  const { user, changePassword } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } =
    useForm<ChangePasswordValues>({ resolver: zodResolver(changePasswordSchema) });

  const onSubmit = async (v: ChangePasswordValues) => {
    setServerError(null);
    try { await changePassword(v.current_password, v.new_password); navigate("/app", { replace: true }); }
    catch (e) { setServerError(e instanceof ApiError ? e.message : "Could not change the password. Try again."); }
  };

  return (
    <div className="max-w-md">
      <h1 className="text-2xl font-semibold">Change password</h1>
      {user?.must_change_password && (
        <p className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">You are using a temporary password. Choose your own to continue.</p>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 grid gap-4">
        <Field label="Current password" type="password" autoComplete="current-password" {...register("current_password")} error={errors.current_password?.message} />
        <Field label="New password" type="password" autoComplete="new-password" {...register("new_password")} error={errors.new_password?.message} />
        <Field label="Confirm new password" type="password" autoComplete="new-password" {...register("confirm")} error={errors.confirm?.message} />
        {serverError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{serverError}</p>}
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : "Save new password"}</Button>
      </form>
    </div>
  );
}
