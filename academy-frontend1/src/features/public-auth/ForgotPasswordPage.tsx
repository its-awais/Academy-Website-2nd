import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, useNavigate } from "react-router-dom";
import { Field } from "@/component/ui/field";
import { errorMessage, useAuthConfig, useForgotPassword } from "./api";
import { emailSchema } from "./schemas";
import { saveChallenge, turnstileSiteKey } from "./storage";
import AuthCard from "./components/AuthCard";
import AuthSubmitButton from "./components/AuthSubmitButton";
import FormError from "./components/FormError";
import TurnstileWidget from "./components/TurnstileWidget";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const config = useAuthConfig();
  const forgot = useForgotPassword();
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { register, handleSubmit, formState: { errors } } = useForm<{ email: string }>({ resolver: zodResolver(emailSchema) });
  const available = !!config.data?.password_reset && !!turnstileSiteKey();

  const onSubmit = handleSubmit(({ email }) =>
    forgot.mutate({ email, turnstile_token: token }, {
      onSuccess: (c) => { saveChallenge(c, "reset", "/account"); navigate("/reset-password"); },
      onError: () => setAttempt((n) => n + 1),
    }));

  return (
    <AuthCard title="Reset your password" intro="Enter your account email and we’ll send a 6-digit code.">
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div data-enter><Field label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} /></div>
        <TurnstileWidget action="forgot" attempt={attempt} onToken={setToken} />
        <FormError message={forgot.error ? errorMessage(forgot.error) : null} />
        {config.data && !available && <p role="status" className="text-sm text-amber-800">Password reset is not available yet.</p>}
        <AuthSubmitButton loading={forgot.isPending} disabled={!available || !token}>Send reset code</AuthSubmitButton>
      </form>
      <Link data-enter to="/login" className="justify-self-center text-sm text-indigo-700 hover:underline">Back to log in</Link>
    </AuthCard>
  );
}
