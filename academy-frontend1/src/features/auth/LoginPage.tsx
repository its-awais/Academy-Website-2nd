
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { ApiError } from "@/lib/api";
import { useAuth } from "@/features/auth/AuthContext";
import { loginSchema, type LoginValues } from "@/features/auth/schemas";
import { Button } from "@/component/ui/button";
import { Field } from "@/component/ui/field";

export default function LoginPage() {
  const { user, login } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  // Return the user to the requested page after successful login.
  const from =
    (location.state as { from?: string } | null)?.from ?? "/app";

  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  // Already authenticated users should not see the login page.
  if (user) {
    return <Navigate to={from} replace />;
  }

  // Both Admin and Subadmin authenticate through the staff portal.
  const onSubmit = async (values: LoginValues) => {
    setServerError(null);

    try {
      await login(values.email, values.password, "staff");

      navigate(from, { replace: true });
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : "Could not reach the server. Check your connection and try again."
      );
    }
  };

  return (
    <div className="mx-auto max-w-sm py-16">
      <h1 className="text-2xl font-semibold">Staff login</h1>

      <p className="mt-1 text-sm text-slate-600">
        Sign in using your authorized staff account. Admin and Subadmin
        accounts are supported. Accounts are created by the Admin.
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
    </div>
  );
}
