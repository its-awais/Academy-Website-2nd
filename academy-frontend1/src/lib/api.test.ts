import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "@/lib/api";
import { json } from "@/test/helpers";

afterEach(() => { vi.unstubAllGlobals(); document.cookie = "csrf_token=; max-age=0"; });

describe("api client", () => {
  it("sends cookies and the CSRF header on state-changing requests only", async () => {
    document.cookie = "csrf_token=abc123";
    const fetchMock = vi.fn(() => json(200, { ok: true }));
    vi.stubGlobal("fetch", fetchMock);
    await api("/things");
    await api("/things", { method: "POST", body: { a: 1 } });
    const [getInit, postInit] = fetchMock.mock.calls.map((c) => (c as unknown as [string, RequestInit])[1]);
    expect(getInit.credentials).toBe("include");
    expect((getInit.headers as Record<string, string>)["X-CSRF-Token"]).toBeUndefined();
    expect((postInit.headers as Record<string, string>)["X-CSRF-Token"]).toBe("abc123");
  });

  it("refreshes once after a 401 and retries the original request", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn((url: string) => {
      calls.push(url);
      if (url.endsWith("/auth/refresh")) return json(200, {});
      return calls.filter((c) => c.endsWith("/data")).length === 1 ? json(401, {}) : json(200, { value: 7 });
    }));
    expect(await api<{ value: number }>("/data")).toEqual({ value: 7 });
    expect(calls.map((c) => c.split("/").pop())).toEqual(["data", "refresh", "data"]);
  });

  it("turns the backend error shape into an ApiError and does not refresh on login failures", async () => {
    const fetchMock = vi.fn(() => json(401, { error: { code: "invalid_credentials", message: "Incorrect email or password", request_id: "r1" } }));
    vi.stubGlobal("fetch", fetchMock);
    const err = await api("/auth/login", { method: "POST", body: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 401, code: "invalid_credentials", requestId: "r1" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
