import { useRef, type ClipboardEvent, type KeyboardEvent } from "react";

const LENGTH = 6;

export default function VerificationCodeInput({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => boxes.current[Math.max(0, Math.min(i, LENGTH - 1))]?.focus();

  // Writes digits from box `at` onwards. The value never has gaps.
  const write = (at: number, text: string) => {
    const digits = text.replace(/\D/g, "");
    if (!digits) return;
    const start = digits.length >= LENGTH ? 0 : Math.min(at, value.length);
    const next = (value.slice(0, start) + digits + value.slice(start + digits.length)).slice(0, LENGTH);
    onChange(next);
    focus(start + digits.length);
  };

  const onKeyDown = (i: number, e: KeyboardEvent) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      const at = value[i] ? i : i - 1;
      if (at >= 0) { onChange(value.slice(0, at) + value.slice(at + 1)); focus(at); }
    }
    if (e.key === "ArrowLeft") focus(i - 1);
    if (e.key === "ArrowRight") focus(i + 1);
  };

  const onPaste = (i: number, e: ClipboardEvent) => { e.preventDefault(); write(i, e.clipboardData.getData("text")); };

  return (
    <fieldset disabled={disabled}>
      <legend className="mb-1.5 text-sm font-medium text-slate-700">6-digit code</legend>
      <div className="grid grid-cols-6 gap-2">
        {Array.from({ length: LENGTH }, (_, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} value={value[i] ?? ""}
            aria-label={`Digit ${i + 1}`} inputMode="numeric" autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={i === 0} onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const typed = e.target.value;
              // A box that already held a digit reports both; keep the new one.
              write(i, typed.length === 2 && value[i] ? typed.replace(value[i], "") : typed);
            }}
            onKeyDown={(e) => onKeyDown(i, e)} onPaste={(e) => onPaste(i, e)}
            className="h-13 w-full min-w-0 rounded-md border border-slate-300 text-center text-xl font-semibold disabled:bg-slate-100" />
        ))}
      </div>
    </fieldset>
  );
}
