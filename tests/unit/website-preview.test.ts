import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ClinicSite } from "@/components/site/clinic-site";
import { draftSnapshot, findTemplate, templateSnapshot, TEMPLATES } from "@/modules/website/templates";
import type { WebsiteDraft } from "@/modules/website/sections";

const baseDraft = (): WebsiteDraft => ({
  theme: { preset: "slate", font: "sans" },
  enabledLocales: ["de", "en"],
  defaultLocale: "de",
  sections: [{ id: "about", type: "about", visible: true, title: { de: "Über" }, body: { de: "Text" } }],
});

describe("findTemplate", () => {
  it("finds a known template and nothing for an unknown key", () => {
    expect(findTemplate("dental")?.key).toBe("dental");
    expect(findTemplate("xyz")).toBeUndefined();
  });
});

describe("templateSnapshot", () => {
  it("takes theme and sections from the template and locales from the draft", () => {
    const tpl = findTemplate("dermatology")!;
    const snap = templateSnapshot(tpl, baseDraft());
    expect(snap.theme).toEqual({ preset: "rose", font: "serif" });
    expect(snap.sections).toHaveLength(tpl.sections.length);
    expect(snap.enabledLocales).toEqual(["de", "en"]);
    expect(snap.defaultLocale).toBe("de");
    expect(snap.templateKey).toBe("dermatology");
  });

  it("does not mutate the draft or the template", () => {
    const draft = baseDraft();
    const before = structuredClone(draft);
    const tplBefore = structuredClone(TEMPLATES);
    const snap = templateSnapshot(findTemplate("dental")!, draft);
    snap.sections.pop();
    (snap.sections[0] as { visible: boolean }).visible = false;
    snap.theme.preset = "violet";
    expect(draft).toEqual(before);
    expect(TEMPLATES).toEqual(tplBefore);
  });
});

describe("draftSnapshot", () => {
  it("keeps the draft's theme and sections", () => {
    const draft = baseDraft();
    const snap = draftSnapshot(draft, "dental");
    expect(snap.theme).toEqual(draft.theme);
    expect(snap.sections).toEqual(draft.sections);
    expect(snap.templateKey).toBe("dental");
    expect(snap.versionNumber).toBe(0);
  });
});

describe("ClinicSite preview mode", () => {
  const site = (sections: WebsiteDraft["sections"]) => ({
    clinic: { id: "c1", slug: "demo", name: "Praxis Demo", currency: "EUR", contactEmail: null, contactPhone: null, timezone: "Europe/Berlin" },
    catalogue: { branches: [], services: [], doctors: [], branchHours: [] },
    snapshot: draftSnapshot({ ...baseDraft(), sections }, "dental"),
  });
  const sections: WebsiteDraft["sections"] = [
    { id: "hero", type: "hero", visible: true, title: { de: "Willkommen" }, subtitle: { de: "Sub" }, ctaLabel: { de: "Buchen" } },
    { id: "about", type: "about", visible: true, title: { de: "Über" }, body: { de: "Text" } },
    { id: "faq", type: "faq", visible: false, title: { de: "FAQ" }, items: [] },
  ];
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(ClinicSite, { site: site(sections), locale: "de", basePath: "/site/demo", ...props } as Parameters<typeof ClinicSite>[0]));

  it("renders the public markup unchanged when not interactive", () => {
    const html = render({});
    expect(html).not.toContain("data-section-id");
    expect(html).toMatchInlineSnapshot(`"<div lang="de" dir="ltr" class="" style="color:#0f172a"><header class="flex items-center justify-between bg-white px-6 py-4 shadow-sm"><strong class="text-lg" style="color:#334155">Praxis Demo</strong><nav class="flex items-center gap-3 text-sm"><a aria-current="true" class="font-semibold underline" href="/site/demo?lang=de">DE</a><a class="" href="/site/demo?lang=en">EN</a><a class="rounded-md px-3 py-1.5 font-medium text-white" style="background:#334155" href="/site/demo/book?lang=de">Online buchen</a></nav></header><main><section class="px-6 py-20 text-center" style="background:#e2e8f0"><h1 class="mx-auto max-w-3xl text-4xl font-bold" style="color:#334155">Willkommen</h1><p class="mx-auto mt-4 max-w-2xl text-lg">Sub</p><a class="mt-8 inline-block rounded-lg px-6 py-3 font-medium text-white" style="background:#334155" href="/site/demo/book?lang=de">Buchen</a></section><section class="mx-auto max-w-3xl px-6 py-12"><h2 class="mb-4 text-2xl font-semibold">Über</h2><p class="whitespace-pre-line">Text</p></section></main><footer class="px-6 py-8 text-center text-xs text-slate-500">© Praxis Demo · Bereitgestellt von Clinicsy</footer></div>"`);
  });

  it("marks visible sections and the active one when interactive", () => {
    const html = render({ preview: true, interactive: { activeSectionId: "about" } });
    expect(html).toContain('data-section-id="hero"');
    expect(html).toMatch(/data-section-id="about"[^>]*data-active="true"/);
    expect(html).not.toMatch(/data-section-id="hero"[^>]*data-active="true"/);
    expect(html).not.toContain('data-section-id="faq"');
  });

  it("renders with an empty catalogue (bare clinic)", () => {
    const html = render({ preview: true, interactive: {} });
    expect(html).toContain("Praxis Demo");
  });
});
