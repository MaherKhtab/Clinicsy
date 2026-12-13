import { describe, expect, it } from "vitest";
import { PERMISSIONS, type Permission } from "@/modules/rbac/permissions";
import { SIDEBAR, isActive, railFor, subActive, subLinks, visibleItems } from "@/app/app/[clinic]/(shell)/nav";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

const perms = (...p: Permission[]) => new Set<Permission>(p);
const item = (id: string) => visibleItems(new Set(PERMISSIONS)).find((i) => i.id === id)!;

describe("clinic sidebar", () => {
  it("shows the owner all 13 sections in the owner's order", () => {
    expect(visibleItems(new Set(PERMISSIONS)).map((i) => i.id)).toEqual([
      "home", "dashboard", "appointments", "patients", "team", "branches", "website",
      "services", "analytics", "finance", "hours", "notifications", "settings",
    ]);
  });

  it("shows a doctor-like member only what their permissions allow", () => {
    expect(visibleItems(perms("appointments.read", "patients.read")).map((i) => i.id))
      .toEqual(["home", "dashboard", "appointments", "patients", "notifications"]);
  });

  it("links the team section to /staff when the member can invite but not manage doctors", () => {
    expect(visibleItems(perms("staff.invite")).find((i) => i.id === "team")?.path).toBe("/staff");
    expect(item("team").path).toBe("/doctors");
  });

  it("marks home active only on the exact clinic root", () => {
    expect(isActive(item("home"), "/app/x", "/app/x")).toBe(true);
    expect(isActive(item("home"), "/app/x/patients", "/app/x")).toBe(false);
  });

  it("marks a section active on its sub-pages and on the pages it absorbed", () => {
    expect(isActive(item("patients"), "/app/x/patients/abc", "/app/x")).toBe(true);
    expect(isActive(item("website"), "/app/x/domains", "/app/x")).toBe(true);
    expect(isActive(item("team"), "/app/x/staff/abc", "/app/x")).toBe(true);
    expect(isActive(item("settings"), "/app/x/audit", "/app/x")).toBe(true);
    expect(isActive(item("team"), "/app/x/doctorsX", "/app/x")).toBe(false);
  });
});

describe("clinic sidebar text", () => {
  it("has a label for every section, the menu button and the coming-soon line, in ar, de and en", () => {
    const needed = [...SIDEBAR.map((e) => `side.${e.id}`), "side.menu", "side.soon"];
    for (const l of ["ar", "de", "en"] as const) {
      const dict = DICTIONARIES[l] as Record<string, string>;
      expect(needed.filter((k) => !dict[k]), l).toEqual([]);
    }
    expect(DICTIONARIES.ar["side.team" as keyof typeof DICTIONARIES.ar]).toBe("الأطباء والموظفون");
  });
});

describe("clinic sidebar sub-links", () => {
  const all = new Set(PERMISSIONS);
  it("keeps the employee pages under the team section for a member who can invite but not manage doctors", () => {
    expect(subLinks("team", perms("staff.invite")).map((s) => s.key)).toEqual(["employees", "roles", "invitations"]);
  });
  it("offers the four website groups, each with its own page, and the audit log under settings", () => {
    expect(subLinks("website", all).map((s) => [s.label, s.path])).toEqual([
      ["site.group.manage", "/website/group/manage"], ["site.group.design", "/website/group/design"],
      ["site.group.content", "/website/group/content"], ["site.group.domain", "/website/group/domain"],
    ]);
    expect(subLinks("website", perms("website.edit"))).toHaveLength(4);
    expect(subLinks("settings", all).map((s) => s.path)).toEqual(["/settings", "/audit"]);
  });
  it("lights the group of the website section that is open", () => {
    const base = "/app/x";
    const g = (id: string) => subLinks("website", all).find((s) => s.path === `/website/group/${id}`)!;
    expect(subActive(g("design"), "/app/x/website/group/design", base)).toBe(true);
    expect(subActive(g("domain"), "/app/x/website/seo", base)).toBe(true);
    expect(subActive(g("domain"), "/app/x/website/domains", base)).toBe(true);
    expect(subActive(g("domain"), "/app/x/domains", base)).toBe(true);
    expect(subActive(g("content"), "/app/x/website/faqs", base)).toBe(true);
    expect(subActive(g("manage"), "/app/x/website/blog", base)).toBe(true);
    expect(subActive(g("manage"), "/app/x/website/seo", base)).toBe(false);
    expect(subActive(g("design"), "/app/x/website", base)).toBe(false);
  });
  it("offers the five appointment pages as in the workspace, the requests link pre-filtered", () => {
    expect(subLinks("appointments", all).map((s) => [s.key, s.label, s.path, s.query ?? ""])).toEqual([
      ["list", "appt.sub.list", "/appointments", ""],
      ["calendar", "appt.sub.calendar", "/appointments/calendar", ""],
      ["new", "appt.sub.new", "/appointments/new", ""],
      ["details", "appt.sub.details", "/appointments/details", ""],
      ["requests", "appt.sub.requests", "/appointments", "status=pending&period=all"],
    ]);
    expect(subLinks("appointments", perms("appointments.read")).map((s) => s.key)).toEqual(["list", "calendar", "details", "requests"]);
  });
  it("lights exactly one appointment page: requests by its filter, details on any single appointment", () => {
    const base = "/app/x";
    const s = (key: string) => subLinks("appointments", all).find((x) => x.key === key)!;
    const lit = (path: string, search = "") => ["list", "calendar", "new", "details", "requests"].filter((k) => subActive(s(k), base + path, base, search));
    expect(lit("/appointments")).toEqual(["list"]);
    expect(lit("/appointments", "?period=week&status=confirmed")).toEqual(["list"]);
    expect(lit("/appointments", "?status=pending&period=all")).toEqual(["requests"]);
    expect(lit("/appointments/calendar", "?view=day")).toEqual(["calendar"]);
    expect(lit("/appointments/new")).toEqual(["new"]);
    expect(lit("/appointments/2b1c7a52-0000-4000-8000-000000000000")).toEqual(["details"]);
    expect(lit("/appointments/details")).toEqual(["details"]);
    expect(lit("/patients")).toEqual([]);
  });
  it("offers the four patient pages; a single patient file lights \"files\"", () => {
    expect(subLinks("patients", all).map((s) => [s.key, s.label, s.path])).toEqual([
      ["list", "pt.sub.list", "/patients"], ["new", "pt.sub.new", "/patients/new"],
      ["files", "pt.sub.files", "/patients/files"], ["visits", "pt.sub.visits", "/patients/visits"],
    ]);
    expect(subLinks("patients", perms("patients.read")).map((s) => s.key)).toEqual(["list", "files", "visits"]);
    const base = "/app/x";
    const s = (key: string) => subLinks("patients", all).find((x) => x.key === key)!;
    const lit = (path: string) => ["list", "new", "files", "visits"].filter((k) => subActive(s(k), base + path, base));
    expect(lit("/patients")).toEqual(["list"]);
    expect(lit("/patients/new")).toEqual(["new"]);
    expect(lit("/patients/files")).toEqual(["files"]);
    expect(lit("/patients/2b1c7a52-0000-4000-8000-000000000000")).toEqual(["files"]);
    expect(lit("/patients/visits")).toEqual(["visits"]);
  });
  it("offers the team, branch, service and finance pages as in the workspace", () => {
    const keys = (id: Parameters<typeof subLinks>[0]) => subLinks(id, all).map((s) => [s.key, s.path]);
    expect(keys("team")).toEqual([["doctors", "/doctors"], ["employees", "/staff"], ["roles", "/staff/roles"], ["invitations", "/staff/invitations"]]);
    expect(keys("branches")).toEqual([["list", "/branches"], ["contact", "/branches/contact"], ["team", "/branches/team"]]);
    expect(keys("services")).toEqual([["list", "/services"], ["categories", "/services/categories"], ["prices", "/services/prices"], ["assignment", "/services/assignment"]]);
    expect(keys("finance")).toEqual([["revenue", "/finance"], ["subscription", "/billing"]]);
    const base = "/app/x";
    const lit = (id: Parameters<typeof subLinks>[0], path: string) => subLinks(id, all).filter((s) => subActive(s, base + path, base)).map((s) => s.key);
    expect(lit("team", "/doctors/2b1c7a52-0000-4000-8000-000000000000")).toEqual(["doctors"]);
    expect(lit("team", "/staff/roles")).toEqual(["roles"]);
    expect(lit("team", "/staff")).toEqual(["employees"]);
    expect(lit("branches", "/branches/new")).toEqual(["list"]);
    expect(lit("branches", "/branches/team")).toEqual(["team"]);
    expect(lit("services", "/services/2b1c7a52-0000-4000-8000-000000000000")).toEqual(["list"]);
    expect(lit("services", "/services/prices")).toEqual(["prices"]);
  });
  it("offers nothing when only one of the pages is allowed, or the section has none", () => {
    expect(subLinks("team", perms("doctors.manage"))).toEqual([]);
    expect(subLinks("home", all)).toEqual([]);
  });
});

describe("railFor", () => {
  const base = "/app/demo";
  it("folds the main sidebar to icons on the settings pages", () => {
    expect(railFor("/app/demo/settings", base)).toBe(true);
    expect(railFor("/app/demo/settings/billing", base)).toBe(true);
  });
  it("keeps it open everywhere else, including look-alike paths", () => {
    expect(railFor("/app/demo", base)).toBe(false);
    expect(railFor("/app/demo/audit", base)).toBe(false);
    expect(railFor("/app/demo/settingsx", base)).toBe(false);
    expect(railFor("/app/other/settings", base)).toBe(false);
  });
});
