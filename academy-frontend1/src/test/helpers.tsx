import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import { AuthProvider } from "@/features/auth/AuthContext";
import { routes } from "@/routes/router";
import type { Me } from "@/types/api";

export const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));

export const adminMe: Me = {
  user: { id: "1", full_name: "Main Admin", email: "admin@example.com", role: "admin", is_active: true, must_change_password: false, last_login_at: null, created_at: "2026-01-01T00:00:00Z" },
  permissions: ["users:manage", "settings:manage", "payments:view"],
};
export const subadminMe: Me = { user: { ...adminMe.user, id: "2", full_name: "Sub Admin", role: "subadmin" }, permissions: ["payments:view"] };

type Handler = (url: string, init?: RequestInit) => Promise<Response> | undefined;

/** Stubs fetch. `me` = response for GET /auth/me (null = 401). Extra handlers can be added per test. */
export function mockApi(me: Me | null, extra: Handler = () => undefined) {
  const fn = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const custom = extra(url, init);
    if (custom) return custom;
    if (url.endsWith("/auth/me")) return me ? json(200, me) : json(401, { error: { code: "not_authenticated", message: "Not authenticated" } });
    if (url.endsWith("/auth/refresh")) return json(401, { error: { code: "not_authenticated", message: "Not authenticated" } });
    return json(404, { error: { code: "not_found", message: "Not found" } });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

export function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={qc}>
      <AuthProvider><RouterProvider router={router} /></AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}
