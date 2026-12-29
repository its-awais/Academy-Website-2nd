import { useEffect, useState } from "react";

const secondsLeft = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000));

export default function ResendButton({ resendAt, loading, onClick }: { resendAt: number; loading: boolean; onClick: () => void }) {
  const [left, setLeft] = useState(() => secondsLeft(resendAt));
  useEffect(() => {
    setLeft(secondsLeft(resendAt));
    const timer = setInterval(() => setLeft(secondsLeft(resendAt)), 500);
    return () => clearInterval(timer);
  }, [resendAt]);
  return (
    <button data-enter type="button" onClick={onClick} disabled={loading || left > 0}
      className="justify-self-center text-sm font-medium text-indigo-700 disabled:text-slate-500">
      {loading ? "Sending…" : left > 0 ? `Resend code in ${left}s` : "Resend code"}
    </button>
  );
}
