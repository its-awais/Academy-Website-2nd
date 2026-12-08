import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { adminMe, json, mockApi, renderAt, subadminMe } from "@/test/helpers";

afterEach(() => vi.unstubAllGlobals());

const course = (n: string, label: string, months: number | null) => ({
  slug: n.toLowerCase().replace(/\W+/g, "-"), name: n, duration_label: label, duration_months: months, description: `About ${n}`,
});
const COURSES = [course("Graphic Designing", "2 months", 2), course("CIT", "6 months", 6), course("Spoken English", "3 months", 3), course("Website Designing", "Duration to be announced", null)];
const INFO = { academy_name: "Bright Academy", tagline: "Learn in class", about_text: "First paragraph.\n\nSecond paragraph.", address: "12 Main Road", phone: "0300 123 4567", email: "hello@bright.test", opening_hours: "" };

const publicApi = (me = null as typeof adminMe | null) =>
  mockApi(me, (url) => {
    if (url.endsWith("/public/courses")) return json(200, COURSES);
    if (url.endsWith("/public/courses/cit")) return json(200, COURSES[1]);
    if (url.includes("/public/courses/")) return json(404, { error: { code: "not_found", message: "Course not found" } });
    if (url.endsWith("/public/academy-info")) return json(200, INFO);
    return undefined;
  });

describe("public website (all content comes from the API)", () => {
  it("home page shows the academy name and courses from the database", async () => {
    publicApi();
    renderAt("/");
    expect(await screen.findByRole("heading", { name: "Bright Academy" })).toBeInTheDocument();
    expect(await screen.findByText("Graphic Designing")).toBeInTheDocument();
    expect(screen.queryByText(/built in the next phase/i)).not.toBeInTheDocument();
  });

  it("courses page lists every course and filters by length", async () => {
    publicApi();
    renderAt("/courses");
    expect(await screen.findByText("4 of 4 courses")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "6 months or more" }));
    expect(screen.getByText("1 of 4 courses")).toBeInTheDocument();
    expect(screen.getByText("CIT")).toBeInTheDocument();
    expect(screen.queryByText("Graphic Designing")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "3 months" }));
    expect(screen.getByText("Spoken English")).toBeInTheDocument();
  });

  it("courses page search narrows the list and shows an empty state", async () => {
    publicApi();
    renderAt("/courses");
    await screen.findByText("4 of 4 courses");
    await userEvent.type(screen.getByLabelText("Search courses"), "zzz");
    expect(await screen.findByText(/No courses match/)).toBeInTheDocument();
  });

  it("shows an error with a retry button when the courses cannot be loaded", async () => {
    mockApi(null, (url) => url.endsWith("/public/courses") ? json(500, { error: { code: "internal_error", message: "x" } }) : undefined);
    renderAt("/courses");
    const alert = await screen.findByRole("alert", {}, { timeout: 4000 });
    expect(within(alert).getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("course detail page shows the course, and a friendly message for unknown courses", async () => {
    publicApi();
    renderAt("/courses/cit");
    expect(await screen.findByRole("heading", { name: "CIT" })).toBeInTheDocument();
    expect(screen.getByText("About CIT")).toBeInTheDocument();
  });

  it("course detail page handles a course that does not exist", async () => {
    publicApi();
    renderAt("/courses/nope");
    expect(await screen.findByText("Course not found")).toBeInTheDocument();
  });

  it("contact page shows only the details that exist, with working phone and email links", async () => {
    publicApi();
    renderAt("/contact");
    expect(await screen.findByText("12 Main Road")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "0300 123 4567" })).toHaveAttribute("href", "tel:03001234567");
    expect(screen.getByRole("link", { name: "hello@bright.test" })).toHaveAttribute("href", "mailto:hello@bright.test");
    expect(screen.queryByText("Opening hours")).not.toBeInTheDocument();  // empty fields are hidden
  });

  it("about page shows the academy's own text", async () => {
    publicApi();
    renderAt("/about");
    expect(await screen.findByText("Second paragraph.")).toBeInTheDocument();
  });

  it("navigation offers both the staff and the admin login portals", async () => {
    publicApi();
    renderAt("/");
    await screen.findByRole("heading", { name: "Bright Academy" });
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).getByRole("link", { name: "Staff login" })).toHaveAttribute("href", "/staff/login");
    expect(within(nav).getByRole("link", { name: "Admin login" })).toHaveAttribute("href", "/admin/login");
  });
});

describe("academy settings page", () => {
  it("lets the Admin edit and save, sending the changes to the API", async () => {
    const fetchMock = mockApi(adminMe, (url, init) => {
      if (url.endsWith("/settings/academy") && init?.method === "PATCH") return json(200, { ...INFO, academy_name: "New Name" });
      if (url.endsWith("/settings/academy")) return json(200, INFO);
      return undefined;
    });
    renderAt("/app/settings");
    const name = await screen.findByLabelText("Academy name");
    await waitFor(() => expect(name).toHaveValue("Bright Academy"));
    await userEvent.clear(name);
    await userEvent.type(name, "New Name");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/Saved/)).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, i]) => (i as RequestInit | undefined)?.method === "PATCH")!;
    expect(JSON.parse((patch[1] as RequestInit).body as string).academy_name).toBe("New Name");
  });

  it("validates before sending", async () => {
    mockApi(adminMe, (url) => url.endsWith("/settings/academy") ? json(200, INFO) : undefined);
    renderAt("/app/settings");
    const name = await screen.findByLabelText("Academy name");
    await waitFor(() => expect(name).toHaveValue("Bright Academy"));
    await userEvent.clear(name);
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter the academy name")).toBeInTheDocument();
  });

  it("is blocked for a Subadmin and hidden from their menu", async () => {
    mockApi(subadminMe);
    renderAt("/app/settings");
    expect(await screen.findByText("You don’t have access to this page")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Academy settings/ })).not.toBeInTheDocument();
  });
});
