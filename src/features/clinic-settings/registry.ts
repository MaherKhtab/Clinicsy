import type { Permission } from "@/modules/rbac/permissions";

/**
 * The settings area: its own sidebar, four groups of sections. `ready` = runs on a real backend; the rest show
 * disabled ("قيد التجهيز"). `perm: null` = every member (own language, help).
 */
export const SETTINGS_GROUPS = ["clinic", "site", "account", "help"] as const;
export type SettingsGroup = (typeof SETTINGS_GROUPS)[number];

export type SettingsSectionId =
  | "general" | "localization" | "language"
  | "social" | "cookies" | "privacy" | "status"
  | "plan" | "billing" | "users" | "payments" | "checkout" | "customers"
  | "support";
export type SettingsSection = { id: SettingsSectionId; group: SettingsGroup; ready: boolean; perm: Permission | null };

const s = (id: SettingsSectionId, group: SettingsGroup, ready: boolean, perm: Permission | null): SettingsSection => ({ id, group, ready, perm });

export const SETTINGS_SECTIONS: readonly SettingsSection[] = [
  s("general", "clinic", true, "settings.manage"),
  s("localization", "clinic", true, "settings.manage"),
  s("language", "clinic", true, null),
  s("social", "site", false, "settings.manage"),
  s("cookies", "site", false, "settings.manage"),
  s("privacy", "site", false, "settings.manage"),
  s("status", "site", true, "website.edit"),
  s("plan", "account", true, "billing.manage"),
  s("billing", "account", true, "billing.manage"),
  s("users", "account", true, "staff.invite"),
  s("payments", "account", false, "billing.manage"),
  s("checkout", "account", false, "settings.manage"),
  s("customers", "account", false, "settings.manage"),
  s("support", "help", true, null),
];

export const findSettingsSection = (id: string): SettingsSection | undefined => SETTINGS_SECTIONS.find((x) => x.id === id);

/** The sections this member may open. */
export const settingsSections = (can: (p: Permission) => boolean): SettingsSection[] => SETTINGS_SECTIONS.filter((x) => x.perm === null || can(x.perm));

/** Lower case, Arabic hamza/alef forms, taa marbuta and alef maqsura folded, diacritics dropped. */
const fold = (v: string) =>
  v.toLowerCase().normalize("NFC").replace(/[ً-ْٰ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

/** The settings search card: every word of the query must appear in the label or the description. */
export function filterSettings<I extends { label: string; desc: string }>(items: I[], query: string): I[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((i) => { const hay = fold(`${i.label} ${i.desc}`); return words.every((w) => hay.includes(w)); });
}
