import { z } from "zod";

export const clinicRoles = ["owner", "admin", "receptionist", "doctor"] as const;
export const platformRoles = ["owner", "support", "auditor"] as const;
/** أقسام المواقع كما في modules/website/sections.ts */
export const sectionTypes = ["hero", "about", "services", "doctors", "hours", "booking", "faq", "testimonials", "contact"] as const;
export const flagFeatures = ["booking", "reminders", "customRoles"] as const;
export const limitFeatures = ["staff", "doctors", "branches", "languages", "domains", "storageMb"] as const;
export type Feature = (typeof flagFeatures)[number] | (typeof limitFeatures)[number];
export const priorities = ["urgent", "high", "normal", "low"] as const;
export const ticketStatuses = ["open", "waiting", "solved"] as const;
export const templateStatuses = ["draft", "published", "archived"] as const;
export const settingTabs = ["notifications", "regional", "maintenance", "retention", "backup", "keys"] as const;
export type SettingTab = (typeof settingTabs)[number];
export const noticeEvents = ["payment_failed", "trial_ending", "ticket_new", "job_failed"] as const;
export const timeZones = ["Europe/Berlin", "Europe/Vienna", "Europe/Zurich", "Asia/Damascus", "UTC"] as const;
const localeList = ["ar", "en", "de"] as const;

/** هوية الشخص. بلا role: الأدوار على العضويات، وقد تختلف من عيادة لأخرى. */
export type Person = { id: string; name: string; email: string; verifiedAt: string | null; locked: boolean; mfa: boolean; createdAt: string };
export type Session = { id: string; personId: string; device: string; createdAt: string; expiresAt: string; current: boolean };
export type Login = { id: string; personId: string; kind: "signed_in" | "failed" | "new_device" | "password_changed" | "mfa_on"; at: string };
export type Recovery = { id: string; personId: string; at: string; expiresAt: string; status: "pending" | "used" | "cancelled" };
export type Template = {
  id: string;
  name: string;
  primary: string;
  background: string;
  ink: string;
  sections: (typeof sectionTypes)[number][];
  image: string | null;
  status: (typeof templateStatuses)[number];
  version: number;
  history: { version: number; at: string; actor: string }[];
};
export type Flag = { id: string; enabled: boolean; percent: number; plans: string[]; updatedAt: string };
export type ReplyTemplate = { id: string; name: string; locale: (typeof localeList)[number]; body: string; archived: boolean };
export type Message = { id: string; from: "clinic" | "team"; author: string; body: string; at: string };
export type ApiKey = { id: "payments" | "email" | "storage"; last4: string; rotatedAt: string; usedAt: string; enabled: boolean; rotationRequested: string | null };
export type Backup = { id: string; at: string; sizeMb: number; ok: boolean };
export type Settings = {
  notifications: { senderName: string; replyTo: string; events: string[] };
  regional: { defaultLocale: string; locales: string[]; timeZone: string };
  maintenance: { enabled: boolean; ar: string; en: string; de: string };
  retention: { auditDays: number; loginDays: number; ticketDays: number };
  backup: { frequency: "daily" | "weekly"; hour: number; keep: number };
};
export type Platform = {
  persons: Person[];
  roles: { personId: string; role: (typeof platformRoles)[number] }[];
  sessions: Session[];
  logins: Login[];
  recoveries: Recovery[];
  templates: Template[];
  flags: Flag[];
  replies: ReplyTemplate[];
  messages: Record<string, Message[]>;
  assignees: Record<string, string>;
  acks: Record<string, { actor: string; at: string }>;
  settings: Settings;
  keys: ApiKey[];
  backups: Backup[];
  restores: { backupId: string; actor: string; at: string }[];
};

const id = z.string().min(1, "required").max(60, "required");
const reason = z.string().trim().min(10, "reason").max(500, "reason");
const list = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.string().catch("").transform((s) => s.split(",").filter(Boolean)).pipe(z.array(z.enum(values, "choice")));
const on = z.string().optional().transform((v) => v === "on");
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "color").transform((s) => s.toUpperCase());
const int = (min: number, max: number) => z.coerce.number<string>("number").int("number").min(min, "number").max(max, "number");
const text = (max: number) => z.string().trim().min(2, "required").max(max, "tooLong");
const optional = z.string().optional().transform((v) => v || undefined);

/** كل أمر له شكل صريح. الأمر غير المعروف أو الحقل الناقص يُرفض قبل أن يصل إلى القواعد. */
export const commandSchemas = {
  session_revoke: z.object({ id, reason }),
  sessions_revoke_all: z.object({ id, reason }),
  person_lock: z.object({ id, reason, confirm: z.string().trim() }),
  person_unlock: z.object({ id, reason }),
  recovery_cancel: z.object({ id, reason }),
  template_save: z.object({
    id: optional, name: text(40), primary: hex, background: hex, ink: hex,
    sections: list(sectionTypes).refine((s) => s.length > 0, "sections").refine((s) => new Set(s).size === s.length, "sections"),
    image: z.string().optional().transform((v) => v || null),
  }),
  template_status: z.object({ id, status: z.enum(templateStatuses), reason }),
  feature_set: z.object({ plan: id, feature: z.enum([...flagFeatures, ...limitFeatures]), value: int(0, 1_000_000), reason }),
  flag_set: z.object({ id, enabled: on, percent: int(0, 100), plans: list(["starter", "professional", "multi_location"]), reason }),
  ticket_update: z.object({ id, priority: z.enum(priorities), status: z.enum(ticketStatuses), assignee: z.string().max(60) }),
  ticket_reply: z.object({ id, body: text(2000) }),
  reply_save: z.object({ id: optional, name: text(60), locale: z.enum(localeList, "choice"), body: text(2000) }),
  reply_archive: z.object({ id, reason }),
  alert_ack: z.object({ id, reason }),
  settings_notifications: z.object({ senderName: text(60), replyTo: z.string().trim().toLowerCase().pipe(z.email("email")), events: list(noticeEvents) }),
  settings_regional: z.object({ defaultLocale: z.enum(localeList, "choice"), locales: list(localeList).refine((l) => l.length > 0, "choice"), timeZone: z.enum(timeZones, "choice") })
    .refine((v) => v.locales.includes(v.defaultLocale), { message: "defaultLocale", path: ["defaultLocale"] }),
  settings_maintenance: z.object({ enabled: on, ar: text(200), en: text(200), de: text(200), reason }),
  settings_retention: z.object({ auditDays: int(365, 3650), loginDays: int(30, 730), ticketDays: int(90, 1825), reason }),
  settings_backup: z.object({ frequency: z.enum(["daily", "weekly"], "choice"), hour: int(0, 23), keep: int(7, 90) }),
  key_toggle: z.object({ id, reason, confirm: z.string().trim() }),
  key_rotate: z.object({ id, reason }),
  backup_restore: z.object({ id, reason, confirm: z.string().trim() }),
};
export type Cmd = keyof typeof commandSchemas;
export type Input<C extends Cmd> = z.infer<(typeof commandSchemas)[C]>;
export const isCmd = (v: string): v is Cmd => Object.hasOwn(commandSchemas, v);

export const permissionOf: Record<Cmd, `platform.${string}`> = {
  session_revoke: "platform.sessions", sessions_revoke_all: "platform.sessions",
  person_lock: "platform.accounts", person_unlock: "platform.accounts", recovery_cancel: "platform.accounts",
  template_save: "platform.templates", template_status: "platform.templates",
  feature_set: "platform.features", flag_set: "platform.flags",
  ticket_update: "platform.support", ticket_reply: "platform.support", reply_save: "platform.support", reply_archive: "platform.support",
  alert_ack: "platform.alerts",
  settings_notifications: "platform.settings", settings_regional: "platform.settings", settings_maintenance: "platform.settings", settings_retention: "platform.settings", settings_backup: "platform.settings",
  key_toggle: "platform.keys", key_rotate: "platform.keys", backup_restore: "platform.restore",
};
export const platformPermissions = [...new Set(Object.values(permissionOf))];

/** ما يملكه كل دور على مستوى المنصة. */
export const rolePermissions: Record<(typeof platformRoles)[number], string[]> = {
  owner: platformPermissions,
  support: ["platform.support", "platform.sessions"],
  auditor: [],
};
/** صلاحيات العيادة كما في 0003_reference_data.sql */
export const clinicPermissions = [
  "appointments_read", "appointments_create", "appointments_update", "appointments_cancel", "patients_read", "patients_manage", "doctors_manage", "services_manage",
  "branches_manage", "website_edit", "website_publish", "billing_manage", "staff_invite", "settings_manage", "audit_read",
] as const;
const receptionist: string[] = ["appointments_read", "appointments_create", "appointments_update", "appointments_cancel", "patients_read", "patients_manage"];
const doctor: string[] = ["appointments_read", "appointments_update", "patients_read"];
export const clinicRoleHas = (role: (typeof clinicRoles)[number], p: (typeof clinicPermissions)[number]) =>
  role === "owner" || (role === "admin" && p !== "billing_manage") || (role === "receptionist" && receptionist.includes(p)) || (role === "doctor" && doctor.includes(p));
