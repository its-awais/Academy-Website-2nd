import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { Field } from "@/component/ui/field";
import { errorMessage, useAccount, useAuthConfig, useSignup } from "./api";
import { signupSchema } from "./schemas";
import { safeNext, saveChallenge, turnstileSiteKey } from "./storage";
import AuthCard from "./components/AuthCard";
import AuthSubmitButton from "./components/AuthSubmitButton";
import FormError from "./components/FormError";
import PasswordInput from "./components/PasswordInput";
import PasswordStrength from "./components/PasswordStrength";
import SocialAuthButtons from "./components/SocialAuthButtons";
import TurnstileWidget from "./components/TurnstileWidget";

export default function PublicSignupPage() {
  const from = safeNext((useLocation().state as { from?: string } | null)?.from);
  const navigate = useNavigate();
  const { data: account } = useAccount();
  const config = useAuthConfig();
  const signup = useSignup();
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { register, handleSubmit, control, formState: { errors } } =
    useForm<z.infer<typeof signupSchema>>({ resolver: zodResolver(signupSchema), defaultValues: { password: "" } });
  const password = useWatch({ control, name: "password" });
  const available = !!config.data?.email_signup && !!turnstileSiteKey();

  if (account) return <Navigate to={from} replace />;

  const onSubmit = handleSubmit(({ full_name, email, password }) =>
    signup.mutate({ full_name, email, password, turnstile_token: token }, {
      onSuccess: (challenge) => { saveChallenge(challenge, "signup", from); navigate("/verify-email"); },
      onError: () => setAttempt((n) => n + 1),
    }));

  return (
    <AuthCard title="Create your account" intro={<>Already have one? <Link className="font-medium text-indigo-700 hover:underline" to="/login" state={{ from }}>Log in</Link></>}>
      {config.isError && <FormError message={errorMessage(config.error)} />}
      <SocialAuthButtons next={from} />
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div data-enter><Field label="Full name" autoComplete="name" {...register("full_name")} error={errors.full_name?.message} /></div>
        <div data-enter><Field label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} /></div>
        <div data-enter><PasswordInput label="Password" autoComplete="new-password" {...register("password")} error={errors.password?.message} /></div>
        <PasswordStrength value={password ?? ""} />
        <div data-enter><PasswordInput label="Confirm password" autoComplete="new-password" {...register("confirm")} error={errors.confirm?.message} /></div>
        <TurnstileWidget action="signup" attempt={attempt} onToken={setToken} />
        <FormError message={signup.error ? errorMessage(signup.error) : null} />
        {config.data && !available && <p role="status" className="text-sm text-amber-800">Email sign-up is not available yet.</p>}
        <AuthSubmitButton loading={signup.isPending} disabled={!available || !token}>Send verification code</AuthSubmitButton>
      </form>
    </AuthCard>
  );
}
