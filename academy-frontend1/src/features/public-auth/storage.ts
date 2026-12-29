import type { Challenge, Flow } from "./types";

/** The pending verification survives a reload of this tab. It holds no code and no password. */
export interface PendingChallenge { id: string; email: string; flow: Flow; next: string; resendAt: number }
const KEY = "public-auth:challenge";

export function saveChallenge(c: Challenge, flow: Flow, next: string): PendingChallenge {
  const pending = { id: c.challenge_id, email: c.email, flow, next, resendAt: Date.now() + c.resend_in * 1000 };
  sessionStorage.setItem(KEY, JSON.stringify(pending));
  return pending;
}
export function loadChallenge(): PendingChallenge | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; }
}
export const clearChallenge = () => sessionStorage.removeItem(KEY);

/** Same rule as the backend: internal public pages only. */
export function safeNext(path: unknown): string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || /[\\\s]/.test(path)) return "/account";
  return ["", "account", "courses", "about", "contact"].includes(path.split(/[?#]/)[0].split("/")[1]) ? path : "/account";
}

export const turnstileSiteKey = () => (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? "";
