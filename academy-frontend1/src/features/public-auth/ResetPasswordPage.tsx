import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Navigate, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { errorMessage, useResendCode, useResetPassword, useSetAccount } from "./api";
import { resetSchema } from "./schemas";
import { clearChallenge, loadChallenge, saveChallenge } from "./storage";
import AuthCard from "./components/AuthCard";
import AuthSubmitButton from "./components/AuthSubmitButton";
import FormError from "./components/FormError";
import PasswordInput from "./components/PasswordInput";
import PasswordStrength from "./components/PasswordStrength";
import ResendButton from "./components/ResendButton";
import VerificationCodeInput from "./components/VerificationCodeInput";

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const setAccount = useSetAccount();
  const reset = useResetPassword();
  const resend = useResendCode();
  const [pending, setPending] = useState(loadChallenge);
  const [code, setCode] = useState("");
  const { register, handleSubmit, control, formState: { errors } } =
    useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: "" } });
  const password = useWatch({ control, name: "password" });

  if (pending?.flow !== "reset") return <Navigate to="/forgot-password" replace />;

  const onSubmit = handleSubmit(({ password }) =>
    reset.mutate({ challenge_id: pending.id, code, password }, {
      onSuccess: () => {
        clearChallenge();
        setAccount(null);
        navigate("/login", { replace: true, state: { notice: "Password changed. Log in with your new password." } });
      },
    }));

  return (
    <AuthCard title="Choose a new password" intro={<>If <strong>{pending.email}</strong> has an account, we’ve sent it a code.</>}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div data-enter><VerificationCodeInput value={code} onChange={setCode} disabled={reset.isPending} /></div>
        <div data-enter><PasswordInput label="New password" autoComplete="new-password" {...register("password")} error={errors.password?.message} /></div>
        <PasswordStrength value={password ?? ""} />
        <div data-enter><PasswordInput label="Confirm new password" autoComplete="new-password" {...register("confirm")} error={errors.confirm?.message} /></div>
        <FormError message={reset.error ? errorMessage(reset.error) : resend.error ? errorMessage(resend.error) : null} />
        <AuthSubmitButton loading={reset.isPending} disabled={code.length !== 6}>Change password</AuthSubmitButton>
      </form>
      <ResendButton resendAt={pending.resendAt} loading={resend.isPending}
        onClick={() => resend.mutate(pending.id, { onSuccess: (c) => { reset.reset(); setCode(""); setPending(saveChallenge(c, "reset", pending.next)); } })} />
    </AuthCard>
  );
}
