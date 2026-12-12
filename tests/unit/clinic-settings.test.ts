import { describe, expect, it } from "vitest";
import { clinicSettingsSchema } from "@/modules/clinics/validation";
import { filterSettings, findSettingsSection, SETTINGS_GROUPS, SETTINGS_SECTIONS, settingsSections } from "@/features/clinic-settings/registry";
import { isSettingsPart, mergeSettings } from "@/app/app/[clinic]/settings-input";

const current = {
  name: "Praxis Nord", timezone: "Europe/Berlin", defaultLocale: "de", currency: "EUR",
  contactEmail: null, contactPhone: "+49 30 1234", bookingLeadMinutes: 60, bookingHorizonDays: 90,
  slotIntervalMinutes: 15, cancelNoticeHours: 24,
};
const form = (o: Record<string, string>) => { const fd = new FormData(); for (const [k, v] of Object.entries(o)) fd.set(k, v); return fd; };

describe("settings registry", () => {
  it("lists the sections in sidebar order, with the ones that have no backend marked", () => {
    expect(SETTINGS_SECTIONS.map((s) => s.id)).toEqual([
      "general", "localization", "language", "social", "cookies", "privacy", "status",
      "plan", "billing", "users", "payments", "checkout", "customers", "support",
    ]);
    expect(SETTINGS_SECTIONS.filter((s) => !s.ready).map((s) => s.id)).toEqual(["social", "cookies", "privacy", "payments", "checkout", "customers"]);
  });
  it("puts every section in one of four groups, in order", () => {
    expect(SETTINGS_GROUPS).toEqual(["clinic", "site", "account", "help"]);
    expect(SETTINGS_SECTIONS.filter((s) => s.group === "account").map((s) => s.id)).toEqual(["plan", "billing", "users", "payments", "checkout", "customers"]);
  });
  it("finds a section by id and rejects unknown ids", () => {
    expect(findSettingsSection("status")?.perm).toBe("website.edit");
    expect(findSettingsSection("plan")?.perm).toBe("billing.manage");
    expect(findSettingsSection("users")?.perm).toBe("staff.invite");
    expect(findSettingsSection("nope")).toBeUndefined();
  });
  it("shows language and support to every member, the rest only with their permission", () => {
    expect(settingsSections(() => false).map((s) => s.id)).toEqual(["language", "support"]);
    expect(settingsSections((p) => p === "billing.manage").map((s) => s.id)).toEqual(["language", "plan", "billing", "payments", "support"]);
    expect(settingsSections(() => true)).toHaveLength(14);
  });
});

describe("filterSettings", () => {
  const items = [
    { id: "plan", label: "خطة الاشتراك", desc: "باقتك الحالية وحدودها." },
    { id: "billing", label: "الفوترة", desc: "الفواتير وطريقة الدفع." },
    { id: "general", label: "General settings", desc: "Name and booking rules." },
  ];
  it("returns everything for an empty or blank query", () => {
    expect(filterSettings(items, "")).toHaveLength(3);
    expect(filterSettings(items, "   ")).toHaveLength(3);
  });
  it("matches label or description, ignoring case", () => {
    expect(filterSettings(items, "BOOKING").map((i) => i.id)).toEqual(["general"]);
    expect(filterSettings(items, "الفواتير").map((i) => i.id)).toEqual(["billing"]);
  });
  it("ignores hamza and taa marbuta differences in Arabic", () => {
    expect(filterSettings(items, "اشتراك").map((i) => i.id)).toEqual(["plan"]);
    expect(filterSettings(items, "خطه").map((i) => i.id)).toEqual(["plan"]);
    expect(filterSettings(items, "الأشتراك").map((i) => i.id)).toEqual(["plan"]);
  });
  it("needs every word to match", () => {
    expect(filterSettings(items, "name rules").map((i) => i.id)).toEqual(["general"]);
    expect(filterSettings(items, "name invoices")).toEqual([]);
  });
});

describe("mergeSettings", () => {
  it("changes only the general fields and keeps the saved region", () => {
    const out = mergeSettings(current, "general", form({ name: "Praxis Süd", contactEmail: "a@b.de", timezone: "UTC", currency: "USD" }));
    const parsed = clinicSettingsSchema.parse(out);
    expect(parsed.name).toBe("Praxis Süd");
    expect(parsed.contactEmail).toBe("a@b.de");
    expect(parsed.timezone).toBe("Europe/Berlin");
    expect(parsed.currency).toBe("EUR");
  });
  it("changes only the region fields and keeps the saved contact data", () => {
    const out = mergeSettings(current, "localization", form({ timezone: "Asia/Dubai", defaultLocale: "ar", currency: "AED", name: "X" }));
    const parsed = clinicSettingsSchema.parse(out);
    expect(parsed).toMatchObject({ timezone: "Asia/Dubai", defaultLocale: "ar", currency: "AED", name: "Praxis Nord", contactPhone: "+49 30 1234", cancelNoticeHours: 24 });
    expect(parsed.contactEmail).toBeNull();
  });
  it("clears an optional field sent empty", () => {
    expect(clinicSettingsSchema.parse(mergeSettings(current, "general", form({ contactPhone: "" }))).contactPhone).toBeNull();
  });
  it("still validates what was sent", () => {
    expect(() => clinicSettingsSchema.parse(mergeSettings(current, "localization", form({ timezone: "Mars/Base" })))).toThrow();
  });
  it("knows which parts can be saved", () => {
    expect(isSettingsPart("general")).toBe(true);
    expect(isSettingsPart("localization")).toBe(true);
    expect(isSettingsPart("social")).toBe(false);
  });
});
