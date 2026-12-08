import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { adminMe, json, mockApi, renderAt, subadminMe } from "@/test/helpers";

afterEach(() => vi.unstubAllGlobals());

describe("route protection and role-based navigation", () => {
  it("sends visitors who are not logged in from the dashboard to the login page", async () => {
    mockApi(null);
    const router = renderAt("/app");
    await waitFor(() => expect(router.state.location.pathname).toBe("/staff/login"));
    expect(await screen.findByRole("heading", { name: "Staff login" })).toBeInTheDocument();
  });

  it("protects every private route, not just the dashboard", async () => {
    mockApi(null);
    const router = renderAt("/app/users");
    await waitFor(() => expect(router.state.location.pathname).toBe("/staff/login"));
  });

  it("hides Admin-only navigation from a Subadmin and blocks the page itself", async () => {
    mockApi(subadminMe);
    renderAt("/app/users");
    expect(await screen.findByText("You don’t have access to this page")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Staff accounts/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Dashboard/ })).toBeInTheDocument();
  });

  it("shows the staff accounts page to the Admin, loaded from the API", async () => {
    mockApi(adminMe, (url) => url.includes("/users?")
      ? json(200, { items: [{ ...adminMe.user, id: "9", full_name: "Sara Khan", email: "sara@example.com", role: "subadmin" }], total: 1, page: 1, page_size: 10 })
      : undefined);
    renderAt("/app/users");
    expect(await screen.findByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Staff accounts/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Deactivate" })).toBeInTheDocument();
  });

  it("forces a temporary-password account to the change-password page", async () => {
    mockApi({ ...subadminMe, user: { ...subadminMe.user, must_change_password: true } });
    const router = renderAt("/app");
    await waitFor(() => expect(router.state.location.pathname).toBe("/app/change-password"));
    expect(await screen.findByText(/temporary password/i)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Dashboard/ })).not.toBeInTheDocument();
  });
});
