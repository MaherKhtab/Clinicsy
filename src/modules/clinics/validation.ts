import { z } from "zod";
import { isValidTimeZone, TIME_RE } from "@/lib/time";

export const RESERVED_SLUGS = new Set([
  "www", "app", "api", "admin", "dashboard", "mail", "static", "assets", "help", "support", "billing",
  "status", "blog", "docs", "login", "signup", "clinicsy", "_sites", "site",
  // top-level routes of the app, so a clinic address never looks like a page of the platform
  "owner", "workspace", "account", "onboarding", "invite", "manage", "forgot-password", "reset-password", "verify-email",
]);

export const slugSchema = z
  .string().trim().toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "invalid_slug")
  .refine((s) => !RESERVED_SLUGS.has(s), "reserved_slug");

export const timezoneSchema = z.string().refine(isValidTimeZone, "invalid_timezone");
export const localeSchema = z.enum(["ar", "de", "en"]);
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));

export const createClinicSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  timezone: timezoneSchema,
  defaultLocale: localeSchema,
  currency: z.string().regex(/^[A-Z]{3}$/).default("EUR"),
  templateKey: z.enum(["dental", "dermatology", "ophthalmology"]).default("ophthalmology"),
});

export const clinicSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120),
  timezone: timezoneSchema,
  defaultLocale: localeSchema,
  currency: z.string().regex(/^[A-Z]{3}$/),
  contactEmail: z.string().trim().email().max(254).optional().or(z.literal("")).transform((v) => v || null),
  contactPhone: optText(40),
  bookingLeadMinutes: z.coerce.number().int().min(0).max(7 * 24 * 60),
  bookingHorizonDays: z.coerce.number().int().min(1).max(365),
  slotIntervalMinutes: z.coerce.number().int().refine((n) => [5, 10, 15, 20, 30, 60].includes(n)),
  /** patient self-service closes this many hours before the visit (0 = until it starts); optional for older forms */
  cancelNoticeHours: z.coerce.number().int().min(0).max(168).optional(),
});

export const branchSchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: optText(200),
  city: optText(80),
  phone: optText(40),
  timezone: timezoneSchema,
});

export const doctorSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  title: optText(60),
  specialty: optText(120),
  bio: optText(2000),
  email: z.string().trim().email().max(254).optional().or(z.literal("")).transform((v) => v || null),
  photoUrl: z.string().trim().url().startsWith("https://").max(500).optional().or(z.literal("")).transform((v) => v || null),
  serviceIds: z.array(z.string().uuid()).max(100).default([]),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: optText(1000),
  durationMinutes: z.coerce.number().int().min(5).max(480),
  bufferMinutes: z.coerce.number().int().min(0).max(120).default(0),
  priceCents: z.coerce.number().int().min(0).max(10_000_000).optional().nullable(),
  isPublic: z.coerce.boolean().default(true),
});

export const hoursRowSchema = z.object({
  weekday: z.coerce.number().int().min(0).max(6),
  startTime: z.string().regex(TIME_RE),
  endTime: z.string().regex(TIME_RE),
  kind: z.enum(["open", "break"]).default("open"),
}).refine((r) => r.startTime < r.endTime, "start_before_end");

export const weeklyHoursSchema = z.object({
  branchId: z.string().uuid(),
  doctorId: z.string().uuid().nullable(),
  rows: z.array(hoursRowSchema).max(70),
});

export const exceptionSchema = z.object({
  branchId: z.string().uuid().nullable(),
  doctorId: z.string().uuid().nullable(),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  kind: z.enum(["closed", "open"]).default("closed"),
  reason: optText(200),
}).refine((e) => e.startsAt < e.endsAt, "start_before_end");
