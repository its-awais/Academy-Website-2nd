
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/AuthContext";
import { loginSchema, type LoginValues } from "@/features/auth/schemas";
import { Button } from "@/component/ui/button";
import { Field } from "@/component/ui/field";

type LoginPageProps = {
  portal: "admin" | "staff";
};

export default function LoginPage({ portal }: LoginPageProps) {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const from =
    (useLocation().state as { from?: string } | null)?.from ?? "/app";

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  if (user) return <Navigate to={from} replace />;

  const onSubmit = async (v: LoginValues) => {
    setServerError(null);

    try {
      await login(v.email, v.password, portal);
      navigate(from, { replace: true });
    } catch (e) {
      setServerError(
        e instanceof ApiError
          ? e.message
          : "Could not reach the server. Check your connection and try again."
      );
    }
  };

  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="text-2xl font-semibold">
        {portal === "admin" ? "Admin login" : "Staff login"}
      </h1>

      <p className="mt-1 text-sm text-slate-600">
        {portal === "admin"
          ? "Sign in to manage the academy."
          : "For Subadmin and authorized staff accounts. Accounts are created by the Admin."}
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="mt-6 grid gap-4"
      >
        <Field
          label="Email"
          type="email"
          autoComplete="username"
          {...register("email")}
          error={errors.email?.message}
        />

        <Field
          label="Password"
          type="password"
          autoComplete="current-password"
          {...register("password")}
          error={errors.password?.message}
        />

        {serverError && (
          <p
            role="alert"
            className="rounded-md bg-red-50 p-3 text-sm text-red-700"
          >
            {serverError}
          </p>
        )}

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-6 text-sm text-slate-600">
        {portal === "admin"
          ? <>Not the Admin? <Link className="font-medium text-indigo-700 hover:underline" to="/staff/login">Staff login</Link></>
          : <>Are you the Admin? <Link className="font-medium text-indigo-700 hover:underline" to="/admin/login">Admin login</Link></>}
      </p>
    </div>
  );
}
