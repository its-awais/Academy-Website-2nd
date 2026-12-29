import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { json, mockApi, renderAt, adminMe } from "@/test/helpers";
import VerificationCodeInput from "./components/VerificationCodeInput";
import { safeNext } from "./storage";

const NONE = { email_signup: false, email_login: false, password_reset: false, google: false, facebook: false };
const account = { id: "1", full_name: "Visitor One", email: "v@example.com", has_password: true, providers: [] };

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = "public_csrf_token=; max-age=0";
});

const config = (url: string) => (url.endsWith("/public-auth/config") ? json(200, NONE) : undefined);

describe("public authentication", () => {
  it("sends signed-out visitors from account pages to the public login, not the staff one", async () => {
    mockApi(null, config);
    const router = renderAt("/account/profile");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
    expect(router.state.location.state).toEqual({ from: "/account/profile" });
  });

  it("marks unconfigured providers and email login as unavailable", async () => {
    mockApi(null, config);
    renderAt("/login");
    expect(await screen.findByText("Email login is not available yet.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Continue with Google/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Continue with Facebook/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Log in" })).toBeDisabled();
  });

  it("does not treat a staff session as a public account", async () => {
    mockApi(adminMe, config);
    const router = renderAt("/account");
    await waitFor(() => expect(router.state.location.pathname).toBe("/login"));
  });

  it("refreshes an expired public session through the public endpoint only", async () => {
    document.cookie = "public_csrf_token=abc";
    let fresh = false;
    const fetchMock = mockApi(null, (url) => {
      if (url.endsWith("/public-auth/refresh")) { fresh = true; return json(200, account); }
      if (url.endsWith("/account/me")) return fresh ? json(200, account) : json(401, {});
      return config(url);
    });
    renderAt("/account");
    expect(await screen.findByRole("heading", { name: "Welcome, Visitor One" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith("/api/v1/auth/refresh"))).toBe(false);
  });

  it("fills six code boxes from a paste and handles backspace", async () => {
    function Harness() {
      const [v, set] = useState("");
      return <><VerificationCodeInput value={v} onChange={set} /><output>{v}</output></>;
    }
    render(<Harness />);
    await userEvent.click(screen.getByLabelText("Digit 1"));
    await userEvent.paste("12 34-56");
    expect(screen.getByRole("status")).toHaveTextContent("123456");
    await userEvent.keyboard("{Backspace}");
    expect(screen.getByRole("status")).toHaveTextContent("12345");
    await userEvent.keyboard("9");
    expect(screen.getByRole("status")).toHaveTextContent("123459");
  });

  it("only returns people to internal public pages", () => {
    for (const bad of ["//evil.example", "https://evil.example", "/app", "/\\evil", undefined])
      expect(safeNext(bad)).toBe("/account");
    expect(safeNext("/courses/cit")).toBe("/courses/cit");
  });
});
