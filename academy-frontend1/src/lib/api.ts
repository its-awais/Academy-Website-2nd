const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "http://localhost:8002/api/v1";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string,
              public details: unknown = null, public requestId: string | null = null) {
    super(message);
  } 
}

let onAuthExpired: () => void = () => {};
export const setAuthExpiredHandler = (fn: () => void) => { onAuthExpired = fn; };

const readCookie = (name: string) =>
  document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.slice(name.length + 1) ?? "";

// Public website accounts have their own cookies and refresh endpoint, separate from staff.
const isPublicAccount = (path: string) => path.startsWith("/public-auth/") || path.startsWith("/account/");
const csrfCookie = (path: string) => (isPublicAccount(path) ? "public_csrf_token" : "csrf_token");

async function send(path: string, method: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") headers["X-CSRF-Token"] = decodeURIComponent(readCookie(csrfCookie(path)));
  return fetch(BASE + path, { method, headers, credentials: "include", body: body === undefined ? undefined : JSON.stringify(body) });
}

let refreshing: Promise<boolean> | null = null;
const refreshSession = () => (refreshing ??= send("/auth/refresh", "POST").then((r) => r.ok).finally(() => { refreshing = null; }));

let refreshingPublic: Promise<boolean> | null = null;
const refreshPublicSession = () =>
  (refreshingPublic ??= send("/public-auth/refresh", "POST").then((r) => r.ok).finally(() => { refreshingPublic = null; }));

const NO_REFRESH = new Set(["/auth/login", "/auth/refresh", "/auth/logout"]);


export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown } = {}
): Promise<T> {
  const method = opts.method ?? "GET";
  let res = await send(path, method, opts.body);

  if (isPublicAccount(path)) {
    // Only signed-in endpoints are retried: a 401 from /public-auth/login is just a wrong password.
    if (res.status === 401 && path.startsWith("/account/") && readCookie("public_csrf_token") && (await refreshPublicSession()))
      res = await send(path, method, opts.body);
  } else if (res.status === 401 && !NO_REFRESH.has(path)) {
    // On the initial visit, there is no session to refresh.
    const hasCsrfCookie = Boolean(readCookie("csrf_token"));
    const shouldAttemptRefresh = path !== "/auth/me" || hasCsrfCookie;

    if (shouldAttemptRefresh) {
      if (await refreshSession()) {
        res = await send(path, method, opts.body);
      } else if (path !== "/auth/me") {
        onAuthExpired();
      }
    }
  }

  if (!res.ok) {
    const err = (await res.json().catch(() => null))?.error;

    throw new ApiError(
      res.status,
      err?.code ?? "unknown_error",
      err?.message ?? "Request failed",
      err?.details ?? null,
      err?.request_id ?? null
    );
  }

  // Handles successful responses that contain no response body.
if (res.status === 204) {
  return undefined as T;
}

return (await res.json()) as T;
}

