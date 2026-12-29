import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import type { z } from "zod";
import { Field } from "@/component/ui/field";
import { errorMessage, useAccount, useAuthConfig, useLogin } from "./api";
import { publicLoginSchema } from "./schemas";
import { safeNext, turnstileSiteKey } from "./storage";
import AuthCard from "./components/AuthCard";
import AuthSubmitButton from "./components/AuthSubmitButton";
import FormError from "./components/FormError";
import PasswordInput from "./components/PasswordInput";
import SocialAuthButtons from "./components/SocialAuthButtons";
import TurnstileWidget from "./components/TurnstileWidget";

const REDIRECT_ERRORS: Record<string, string> = {
  account_exists: "An account with that email already exists. Log in the way you did before, then connect this provider from your profile.",
  cancelled: "Sign-in was cancelled.",
  provider_failed: "The provider couldn’t sign you in. Please try again.",
  session_expired: "That sign-in took too long or was interrupted. Please try again.",
  account_deactivated: "This account has been deactivated.",
};

export default function PublicLoginPage() {
  const state = useLocation().state as { from?: string; notice?: string } | null;
  const from = safeNext(state?.from);
  const [params] = useSearchParams();
  const { data: account } = useAccount();
  const config = useAuthConfig();
  const login = useLogin();
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const { register, handleSubmit, formState: { errors } } =
    useForm<z.infer<typeof publicLoginSchema>>({ resolver: zodResolver(publicLoginSchema) });
  const available = !!config.data?.email_login && !!turnstileSiteKey();

  if (account) return <Navigate to={from} replace />;

  const onSubmit = handleSubmit((v) =>
    login.mutate({ ...v, turnstile_token: token }, { onError: () => setAttempt((n) => n + 1) }));

  return (
    <AuthCard title="Log in" intro={<>New here? <Link className="font-medium text-indigo-700 hover:underline" to="/signup" state={{ from }}>Create an account</Link></>}>
      {state?.notice && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{state.notice}</p>}
      <FormError message={REDIRECT_ERRORS[params.get("error") ?? ""]} />
      {config.isError && <FormError message={errorMessage(config.error)} />}
      <SocialAuthButtons next={from} />
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div data-enter><Field label="Email" type="email" autoComplete="username" {...register("email")} error={errors.email?.message} /></div>
        <div data-enter><PasswordInput label="Password" autoComplete="current-password" {...register("password")} error={errors.password?.message} /></div>
        <Link data-enter to="/forgot-password" className="-mt-2 justify-self-end text-sm font-medium text-indigo-700 hover:underline">Forgot password?</Link>
        <TurnstileWidget action="login" attempt={attempt} onToken={setToken} />
        <FormError message={login.error ? errorMessage(login.error) : null} />
        {config.data && !available && <p role="status" className="text-sm text-amber-800">Email login is not available yet.</p>}
        <AuthSubmitButton loading={login.isPending} disabled={!available || !token}>Log in</AuthSubmitButton>
      </form>
    </AuthCard>
  );
}
