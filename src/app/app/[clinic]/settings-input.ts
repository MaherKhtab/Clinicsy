/** Form fields each settings page saves; the rest of the clinic row is kept as stored. */
export const SETTINGS_FIELDS = {
  general: ["name", "contactEmail", "contactPhone", "bookingLeadMinutes", "bookingHorizonDays", "slotIntervalMinutes", "cancelNoticeHours"],
  localization: ["timezone", "defaultLocale", "currency"],
} as const;
export type SettingsPart = keyof typeof SETTINGS_FIELDS;

export const isSettingsPart = (v: string): v is SettingsPart => Object.hasOwn(SETTINGS_FIELDS, v);

type Stored = {
  name: string; timezone: string; defaultLocale: string; currency: string; contactEmail: string | null; contactPhone: string | null;
  bookingLeadMinutes: number; bookingHorizonDays: number; slotIntervalMinutes: number; cancelNoticeHours: number;
};

/** The stored settings with only `part`'s fields taken from the form; input for clinicSettingsSchema. */
export function mergeSettings(current: Stored, part: SettingsPart, fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {
    name: current.name, timezone: current.timezone, defaultLocale: current.defaultLocale, currency: current.currency,
    contactEmail: current.contactEmail ?? "", contactPhone: current.contactPhone ?? "",
    bookingLeadMinutes: current.bookingLeadMinutes, bookingHorizonDays: current.bookingHorizonDays,
    slotIntervalMinutes: current.slotIntervalMinutes, cancelNoticeHours: current.cancelNoticeHours,
  };
  for (const key of SETTINGS_FIELDS[part]) {
    const v = fd.get(key);
    if (typeof v === "string") out[key] = v;
  }
  return out;
}
