import { describe, expect, it } from "vitest";
import { PERMISSIONS, type Permission } from "@/modules/rbac/permissions";
import { SIDEBAR, isActive, subLinks, visibleItems } from "@/app/app/[clinic]/(shell)/nav";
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
  it("offers doctors and staff under the team section when both are allowed", () => {
    expect(subLinks("team", all)).toEqual([{ key: "doctors", path: "/doctors" }, { key: "staff", path: "/staff" }]);
  });
  it("offers domains under the website and the audit log under settings", () => {
    expect(subLinks("website", all).map((s) => s.path)).toEqual(["/website", "/domains"]);
    expect(subLinks("settings", all).map((s) => s.path)).toEqual(["/settings", "/audit"]);
  });
  it("offers nothing when only one of the pages is allowed, or the section has none", () => {
    expect(subLinks("team", perms("staff.invite"))).toEqual([]);
    expect(subLinks("home", all)).toEqual([]);
  });
});
