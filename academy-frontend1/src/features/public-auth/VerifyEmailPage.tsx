import { useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Check } from "lucide-react";
import { Field } from "@/component/ui/field";
import { Spinner } from "@/component/common/Spinner";
import { errorMessage, useResendCode, useSetAccount, useSocialEmail, useSocialPending, useVerifyEmail } from "./api";
import { emailSchema } from "./schemas";
import { clearChallenge, loadChallenge, safeNext, saveChallenge, type PendingChallenge } from "./storage";
import type { Account, SocialPending } from "./types";
import { useSuccessEntrance } from "./hooks/useAuthAnimations";
import AuthCard from "./components/AuthCard";
import AuthSubmitButton from "./components/AuthSubmitButton";
import FormError from "./components/FormError";
import ResendButton from "./components/ResendButton";
import VerificationCodeInput from "./components/VerificationCodeInput";

export default function VerifyEmailPage() {
  const [params, setParams] = useSearchParams();
  const social = params.get("social") === "1";
  const [pending, setPending] = useState<PendingChallenge | null>(() => (social ? null : loadChallenge()));
  const socialPending = useSocialPending(social);

  if (social) {
    if (socialPending.isLoading) return <Spinner />;
    if (!socialPending.data) return <Navigate to="/login?error=session_expired" replace />;
    return <SocialEmailStep data={socialPending.data} onSent={(c) => { setPending(c); setParams({}, { replace: true }); }} />;
  }
  if (!pending || pending.flow === "reset") return <Navigate to="/signup" replace />;
  return <CodeStep pending={pending} onPending={setPending} />;
}

function SocialEmailStep({ data, onSent }: { data: SocialPending; onSent: (c: PendingChallenge) => void }) {
  const send = useSocialEmail();
  const { register, handleSubmit, formState: { errors } } =
    useForm<{ email: string }>({ resolver: zodResolver(emailSchema), defaultValues: { email: data.email ?? "" } });
  const onSubmit = handleSubmit(({ email }) =>
    send.mutate(email, { onSuccess: (c) => onSent(saveChallenge(c, "social", safeNext(data.next))) }));
  return (
    <AuthCard title="Verify your email" intro={`One more step to finish signing in with ${data.provider === "google" ? "Google" : "Facebook"}.`}>
      <form onSubmit={onSubmit} noValidate className="grid gap-4">
        <div data-enter><Field label="Email" type="email" autoComplete="email" {...register("email")} error={errors.email?.message} /></div>
        <FormError message={send.error ? errorMessage(send.error) : null} />
        <AuthSubmitButton loading={send.isPending}>Send verification code</AuthSubmitButton>
      </form>
    </AuthCard>
  );
}

function CodeStep({ pending, onPending }: { pending: PendingChallenge; onPending: (p: PendingChallenge) => void }) {
  const navigate = useNavigate();
  const setAccount = useSetAccount();
  const verify = useVerifyEmail();
  const resend = useResendCode();
  const [code, setCode] = useState("");
  const [account, setVerified] = useState<Account | null>(null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    verify.mutate({ challenge_id: pending.id, code }, {
      onSuccess: (data) => { clearChallenge(); setVerified(data); },
      onError: () => setCode(""),
    });
  };
  const onResend = () => resend.mutate(pending.id, {
    onSuccess: (c) => { verify.reset(); setCode(""); onPending(saveChallenge(c, pending.flow, pending.next)); },
  });

  if (account) return <Success onDone={() => { setAccount(account); navigate(pending.next, { replace: true }); }} />;

  return (
    <AuthCard title="Check your email" intro={<>If <strong>{pending.email}</strong> can be used for a new account, we’ve sent it a code. It lasts 10 minutes. Otherwise the email explains what to do.</>}>
      <form onSubmit={onSubmit} className="grid gap-4">
        <div data-enter><VerificationCodeInput value={code} onChange={setCode} disabled={verify.isPending} /></div>
        <FormError message={verify.error ? errorMessage(verify.error) : resend.error ? errorMessage(resend.error) : null} />
        <AuthSubmitButton loading={verify.isPending} disabled={code.length !== 6}>Verify email</AuthSubmitButton>
      </form>
      <ResendButton resendAt={pending.resendAt} loading={resend.isPending} onClick={onResend} />
      <Link data-enter to="/signup" className="justify-self-center text-sm text-indigo-700 hover:underline" onClick={clearChallenge}>Start again</Link>
    </AuthCard>
  );
}

function Success({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useSuccessEntrance(ref);
  useEffect(() => {
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => done.current(), still ? 300 : 1100);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div ref={ref} role="status" className="grid justify-items-center gap-4 text-center">
      <span data-badge className="flex size-20 items-center justify-center rounded-full bg-emerald-600 text-white">
        <Check className="size-10" aria-hidden />
      </span>
      <p data-message className="text-2xl font-bold">Email verified</p>
    </div>
  );
}
