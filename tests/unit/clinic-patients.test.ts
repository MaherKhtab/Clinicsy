import { describe, expect, it } from "vitest";
import { ageOn, countViews, inView, initials, missingOf, parsePtQuery, parseVisitQuery, ptHref, sortRows, visitRange, type PtRow } from "@/features/clinic-patients/query";

const NOW = new Date("2026-12-13T10:00:00Z");
const row = (o: Partial<PtRow>): PtRow => ({
  id: "x", fullName: "A", email: "a@a.test", phone: "+1", dateOfBirth: "1990-01-01", createdAt: new Date("2026-01-01T00:00:00Z"),
  visits: 0, noShows: 0, cancelled: 0, lastVisitAt: null, nextAt: null, ...o,
});

describe("patients query", () => {
  it("reads the list query and falls back on unknown values", () => {
    expect(parsePtQuery({})).toEqual({ view: "all", sort: "recent", page: 1 });
    expect(parsePtQuery({ view: "upcoming", sort: "name", page: "3" })).toEqual({ view: "upcoming", sort: "name", page: 3 });
    expect(parsePtQuery({ view: "nope", sort: ["last"], page: "-1" })).toEqual({ view: "all", sort: "last", page: 1 });
  });
  it("keeps defaults out of the link and resets the page on a change", () => {
    const q = { view: "upcoming", sort: "recent", page: 4 } as const;
    expect(ptHref("/p", q)).toBe("/p?view=upcoming");
    expect(ptHref("/p", q, { page: 2 })).toBe("/p?view=upcoming&page=2");
    expect(ptHref("/p", q, { view: "all" })).toBe("/p");
  });
  it("names the missing contact fields", () => {
    expect(missingOf(row({}))).toEqual([]);
    expect(missingOf(row({ email: null, phone: "", dateOfBirth: null }))).toEqual(["phone", "email", "dateOfBirth"]);
  });
  it("sorts patients into views: upcoming appointment, added in the last 30 days, missing data", () => {
    const soon = row({ id: "s", nextAt: new Date("2026-12-20T09:00:00Z") });
    const fresh = row({ id: "f", createdAt: new Date("2026-12-01T00:00:00Z") });
    const gaps = row({ id: "g", email: null });
    expect([soon, fresh, gaps].filter((r) => inView(r, "upcoming", NOW)).map((r) => r.id)).toEqual(["s"]);
    expect([soon, fresh, gaps].filter((r) => inView(r, "recent", NOW)).map((r) => r.id)).toEqual(["f"]);
    expect([soon, fresh, gaps].filter((r) => inView(r, "incomplete", NOW)).map((r) => r.id)).toEqual(["g"]);
    expect(countViews([soon, fresh, gaps], NOW)).toEqual({ all: 3, upcoming: 1, recent: 1, incomplete: 1 });
  });
  it("orders by newest, by name, or by the most recent visit (never visited last)", () => {
    const a = row({ id: "a", fullName: "سلمى", createdAt: new Date("2026-03-01"), lastVisitAt: null });
    const b = row({ id: "b", fullName: "ألين", createdAt: new Date("2026-05-01"), lastVisitAt: new Date("2026-11-01") });
    const c = row({ id: "c", fullName: "دانة", createdAt: new Date("2026-04-01"), lastVisitAt: new Date("2026-12-01") });
    expect(sortRows([a, b, c], "recent", "ar").map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(sortRows([a, b, c], "name", "ar").map((r) => r.id)).toEqual(["b", "c", "a"]);
    expect(sortRows([a, b, c], "last", "ar").map((r) => r.id)).toEqual(["c", "b", "a"]);
  });
  it("computes the age on a day, and nothing without a birth date", () => {
    expect(ageOn("1990-12-13", "2026-12-13")).toBe(36);
    expect(ageOn("1990-12-14", "2026-12-13")).toBe(35);
    expect(ageOn(null, "2026-12-13")).toBeNull();
  });
  it("takes two initials from a name", () => {
    expect(initials("ليان الأحمد")).toBe("لا");
    expect(initials("  Maria  Müller ")).toBe("MM");
    expect(initials("Noor")).toBe("N");
  });
});

describe("visits query", () => {
  it("reads period, doctor, status and page", () => {
    expect(parseVisitQuery({})).toEqual({ period: "30", doctor: "", status: "", page: 1 });
    expect(parseVisitQuery({ period: "90", doctor: "d1", status: "no_show", page: "2" })).toEqual({ period: "90", doctor: "d1", status: "no_show", page: 2 });
    expect(parseVisitQuery({ period: "5", status: "confirmed" })).toEqual({ period: "30", doctor: "", status: "", page: 1 });
  });
  it("covers the last N days up to and including today", () => {
    expect(visitRange("7", "2026-12-13")).toEqual(["2026-12-07", "2026-12-13"]);
  });
});
