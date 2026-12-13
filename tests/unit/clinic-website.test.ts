import { describe, expect, it } from "vitest";
import { SITE_GROUPS, SITE_SECTIONS, findSiteSection, siteGroups, isSiteGroup } from "@/features/clinic-website/registry";
import { themeFromForm } from "@/app/app/[clinic]/website-input";
import { SECTION_GUIDE } from "@/features/clinic-website/section-guide";
import { SECTION_TYPES } from "@/modules/website/sections";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("website sections registry", () => {
  it("has the four groups with 4, 5, 7 and 6 sections", () => {
    expect(SITE_GROUPS).toEqual(["manage", "design", "content", "domain"]);
    expect(SITE_GROUPS.map((g) => SITE_SECTIONS.filter((s) => s.group === g).length)).toEqual([4, 5, 7, 6]);
  });
  it("marks only the sections with a backend as ready", () => {
    expect(SITE_SECTIONS.filter((s) => s.ready).map((s) => s.id).sort()).toEqual(
      ["colors", "custom", "doctors", "domains", "editor", "faqs", "info", "services", "testimonials", "themes"].sort(),
    );
  });
  it("finds a section by id and nothing for an unknown id", () => {
    expect(findSiteSection("seo")?.group).toBe("domain");
    expect(findSiteSection("nope")).toBeUndefined();
  });
  it("hides domain management without website.publish", () => {
    const editOnly = siteGroups((p) => p === "website.edit");
    expect(editOnly.find((g) => g.id === "domain")!.sections.map((s) => s.id)).not.toContain("domains");
    const both = siteGroups(() => true);
    expect(both.find((g) => g.id === "domain")!.sections.map((s) => s.id)).toContain("domains");
  });
});

describe("colours and typography form", () => {
  it("reads a palette and a font", () => {
    expect(themeFromForm(fd({ preset: "rose", font: "serif" }))).toEqual({ preset: "rose", font: "serif" });
  });
  it("rejects an unknown palette", () => {
    expect(() => themeFromForm(fd({ preset: "#ff0000", font: "sans" }))).toThrow();
  });
});

describe("isSiteGroup", () => {
  it("accepts the four group ids and nothing else", () => {
    expect(["manage", "design", "content", "domain"].every(isSiteGroup)).toBe(true);
    expect(isSiteGroup("domains")).toBe(false);
    expect(isSiteGroup("seo")).toBe(false);
  });
});

describe("editor section guide", () => {
  it("has an icon for every section type", () => {
    for (const type of SECTION_TYPES) expect(SECTION_GUIDE[type]?.icon, type).toBeTruthy();
  });
  it("points the catalogue-driven sections to the page that manages them", () => {
    expect(SECTION_GUIDE.services.managedAt).toBe("/services");
    expect(SECTION_GUIDE.doctors.managedAt).toBe("/doctors");
    // /hours is still a coming-soon page: explain where hours come from, but link nowhere
    expect(SECTION_GUIDE.hours.managed).toBe(true);
    expect(SECTION_GUIDE.hours.managedAt).toBeUndefined();
    expect(SECTION_GUIDE.contact.managedAt).toBe("/settings");
    expect(SECTION_GUIDE.hero.managedAt).toBeUndefined();
  });
  it("has a description, and a managed-elsewhere note where needed, in every language", () => {
    for (const l of ["ar", "de", "en"] as const) {
      const d = DICTIONARIES[l] as Record<string, string>;
      for (const type of SECTION_TYPES) {
        expect(d[`web.guide.${type}`]?.trim(), `${l}:${type}`).toBeTruthy();
        if (SECTION_GUIDE[type].managed) expect(d[`web.guide.${type}.managed`]?.trim(), `${l}:${type}.managed`).toBeTruthy();
      }
      for (const k of ["title", "subtitle", "body", "intro", "ctaLabel", "imageUrl", "mapUrl", "question", "answer", "quote", "author"]) {
        expect(d[`web.ph.${k}`]?.trim(), `${l}:ph.${k}`).toBeTruthy();
      }
    }
  });
});
