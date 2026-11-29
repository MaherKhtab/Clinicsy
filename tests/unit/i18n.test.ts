import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DICTIONARIES, dirOf, translate, type DictKey } from "@/lib/i18n/dictionaries";
import { SECTION_TYPES } from "@/modules/website/sections";

const keys = (l: keyof typeof DICTIONARIES) => Object.keys(DICTIONARIES[l]).sort();
/** Values that are legitimately identical in every language (brand names, placeholders). */
const UNIVERSAL = new Set<DictKey>(["app.name", "common.none", "audit.system"]);

describe("P1-4 dictionaries", () => {
  it("ar, de and en have exactly the same keys and no empty values", () => {
    expect(keys("de")).toEqual(keys("en"));
    expect(keys("ar")).toEqual(keys("en"));
    for (const l of ["ar", "de", "en"] as const) {
      for (const [k, v] of Object.entries(DICTIONARIES[l])) expect(v.trim(), `${l}:${k}`).not.toBe("");
    }
  });

  it("Arabic strings are actually Arabic (no untranslated copies)", () => {
    const untranslated = Object.entries(DICTIONARIES.ar)
      .filter(([k, v]) => !UNIVERSAL.has(k as DictKey) && !/[؀-ۿ]/.test(v))
      .map(([k]) => k);
    expect(untranslated).toEqual([]);
  });

  it("covers every runtime code the UI renders", () => {
    const required: string[] = [
      ...SECTION_TYPES.map((s) => `web.section.${s}`),
      ...["created", "rescheduled", "cancelled", "status.confirmed", "status.completed", "status.no_show"].map((e) => `event.${e}`),
      ...["staff", "patient", "system"].map((a) => `actor.${a}`),
      ...["pending", "confirmed", "cancelled", "completed", "no_show"].map((s) => `status.${s}`),
      ...["owner", "admin", "receptionist", "doctor"].map((r) => `role.${r}`),
      ...[0, 1, 2, 3, 4, 5, 6].map((d) => `weekday.${d}`),
    ];
    // every error code mapped by the forms
    const messages = readFileSync("src/lib/i18n/messages.ts", "utf8");
    const codes = [...messages.matchAll(/"([A-Za-z_]+)"/g)].map((m) => m[1]!).filter((c) => c !== "INTERNAL");
    required.push(...codes.map((c) => `error.${c}`));
    // every appointment event type written by the service
    const svc = readFileSync("src/modules/appointments/service.ts", "utf8");
    for (const m of svc.matchAll(/logEvent\(tx, [^,]+, [^,]+, [`"]([a-z_.]+)(\$\{status\})?[`"]/g)) {
      if (!m[2]) required.push(`event.${m[1]}`);
    }
    const missing = required.filter((k) => !(k in DICTIONARIES.en));
    expect(missing).toEqual([]);
  });

  it("direction and interpolation", () => {
    expect(dirOf("ar")).toBe("rtl");
    expect(dirOf("de")).toBe("ltr");
    expect(translate("de", "onb.step", { n: 3 })).toBe("Schritt 3 von 5");
    expect(translate("ar", "onb.step", { n: 3 })).toBe("الخطوة 3 من 5");
  });
});
