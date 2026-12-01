import { describe, expect, it } from "vitest";
import ar from "../../messages/ar.json";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import arP from "../../messages/platform/ar.json";
import deP from "../../messages/platform/de.json";
import enP from "../../messages/platform/en.json";
import arB from "../../messages/billing/ar.json";
import deB from "../../messages/billing/de.json";
import enB from "../../messages/billing/en.json";
import arC from "../../messages/clinics/ar.json";
import deC from "../../messages/clinics/de.json";
import enC from "../../messages/clinics/en.json";
import arO from "../../messages/overview/ar.json";
import deO from "../../messages/overview/de.json";
import enO from "../../messages/overview/en.json";
import { activeIndex, navItems } from "@/features/owner-shell/nav";
import { PREF_COOKIES, pickLocale, prefsSchema } from "@/lib/prefs";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`])).sort();

describe("owner shell", () => {
  it("has the same keys in every language", () => {
    expect(keys(en)).toEqual(keys(ar));
    expect(keys(de)).toEqual(keys(ar));
    expect(keys(enP)).toEqual(keys(arP));
    expect(keys(deP)).toEqual(keys(arP));
    expect(keys(enB)).toEqual(keys(arB));
    expect(keys(deB)).toEqual(keys(arB));
    expect(keys(enC)).toEqual(keys(arC));
    expect(keys(deC)).toEqual(keys(arC));
    expect(keys(enO)).toEqual(keys(arO));
    expect(keys(deO)).toEqual(keys(arO));
  });
  it("lists the blueprint sections in order", () => {
    expect(navItems.map((i) => i.id)).toEqual(["overview", "clinics", "billing", "users", "templates", "support", "security", "settings"]);
  });
  it("marks the right section active", () => {
    expect(activeIndex("/owner")).toBe(0);
    expect(activeIndex("/owner/clinics/12")).toBe(1);
    expect(activeIndex("/owner/clinics-old")).toBe(-1);
  });
  it("falls back on bad cookies", () => {
    expect(prefsSchema.parse({ locale: "xx", theme: undefined, sidebar: "?" })).toEqual({ locale: "de", theme: "system", sidebar: "open" });
  });
  it("picks the language like the backend: cookie, then browser, then German", () => {
    expect(PREF_COOKIES.locale).toBe("clinicsy_locale");
    expect(pickLocale("en", "ar,de;q=0.8")).toBe("en");
    expect(pickLocale(undefined, "fr-FR,ar;q=0.8")).toBe("ar");
    expect(pickLocale("xx", "fr-FR")).toBe("de");
    expect(pickLocale(undefined, null)).toBe("de");
  });
});
