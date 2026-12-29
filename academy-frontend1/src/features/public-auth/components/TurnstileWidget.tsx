import { useEffect, useRef, useState } from "react";
import { turnstileSiteKey } from "../storage";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
    };
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<void> | null = null;
function loadScript() {
  if (window.turnstile) return Promise.resolve();
  return (loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; s.remove(); reject(new Error("turnstile")); };
    document.head.appendChild(s);
  }));
}

/** A token works once: change `attempt` after each submit to get a new one. */
export default function TurnstileWidget({ action, attempt, onToken }: { action: string; attempt: number; onToken: (token: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let id: string | undefined;
    let gone = false;
    onToken("");
    if (!turnstileSiteKey()) return;
    loadScript().then(() => {
      if (gone || !ref.current || !window.turnstile) return;
      id = window.turnstile.render(ref.current, {
        sitekey: turnstileSiteKey(), action, size: "flexible",
        callback: onToken,
        "expired-callback": () => onToken(""),
        "error-callback": () => onToken(""),
      });
    }).catch(() => setFailed(true));
    return () => { gone = true; if (id) window.turnstile?.remove(id); };
  }, [action, attempt, onToken]);

  if (failed) return <p role="alert" className="text-sm text-red-600">The security check could not load. Check your connection or ad blocker, then reload.</p>;
  return <div ref={ref} className="min-h-16" />;
}
