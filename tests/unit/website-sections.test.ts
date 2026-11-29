import { describe, expect, it } from "vitest";
import { draftSchema, pickLocale, sectionSchema } from "@/modules/website/sections";
import { TEMPLATES } from "@/modules/website/templates";

describe("website section schemas", () => {
  it("all three templates validate and cover ar/de/en", () => {
    expect(TEMPLATES.map((t) => t.key)).toEqual(["dental", "dermatology", "ophthalmology"]);
    for (const t of TEMPLATES) {
      const d = draftSchema.parse({ theme: t.theme, enabledLocales: ["ar", "de", "en"], defaultLocale: "de", sections: t.sections });
      expect(d.sections.length).toBeGreaterThan(5);
      const hero = d.sections.find((s) => s.type === "hero")!;
      expect(hero.type === "hero" && hero.title.ar && hero.title.de && hero.title.en).toBeTruthy();
    }
  });

  it("rejects unknown section types and extra keys (no arbitrary HTML/JS fields)", () => {
    expect(() => sectionSchema.parse({ id: "x", type: "html", visible: true, html: "<script>" })).toThrow();
    expect(() => sectionSchema.parse({ id: "a", type: "about", visible: true, title: {}, body: {}, html: "<b>" })).toThrow();
  });

  it("rejects javascript: and http: URLs", () => {
    const base = { id: "hero", type: "hero", visible: true, title: {}, subtitle: {}, ctaLabel: {} };
    expect(() => sectionSchema.parse({ ...base, imageUrl: "javascript:alert(1)" })).toThrow();
    expect(() => sectionSchema.parse({ ...base, imageUrl: "http://insecure.example/x.png" })).toThrow();
    expect(sectionSchema.parse({ ...base, imageUrl: "https://cdn.example/x.png" })).toBeTruthy();
  });

  it("rejects duplicate ids and a default locale that is not enabled", () => {
    const s = { id: "about", type: "about", visible: true, title: {}, body: {} };
    expect(() => draftSchema.parse({ theme: { preset: "teal", font: "sans" }, enabledLocales: ["de"], defaultLocale: "de", sections: [s, s] })).toThrow();
    expect(() => draftSchema.parse({ theme: { preset: "teal", font: "sans" }, enabledLocales: ["de"], defaultLocale: "en", sections: [] })).toThrow();
  });

  it("rejects free-form theme colours", () => {
    expect(() => draftSchema.parse({ theme: { preset: "red;}</style><script>", font: "sans" }, enabledLocales: ["de"], defaultLocale: "de", sections: [] })).toThrow();
  });

  it("falls back across locales", () => {
    expect(pickLocale({ de: "Hallo" }, "ar", "de")).toBe("Hallo");
    expect(pickLocale({ ar: "مرحبا", de: "Hallo" }, "ar", "de")).toBe("مرحبا");
  });
});
