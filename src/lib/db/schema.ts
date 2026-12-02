/**
 * Typed mirror of db/migrations/*.sql. SQL migrations are the source of truth (RLS, exclusion
 * constraints, SECURITY DEFINER functions are not expressible in Drizzle); this file only gives
 * typed query building. Keep in sync — integration tests exercise every table.
 */
import {
  pgTable, uuid, text, timestamp, boolean, integer, bigint, smallint, jsonb, time, date, primaryKey,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  fullName: text("full_name").notNull(),
  locale: text("locale").notNull().default("en"),
  emailVerifiedAt: ts("email_verified_at"),
  isPlatformAdmin: boolean("is_platform_admin").notNull().default(false),
  mfaSecretEnc: text("mfa_secret_enc"),
  mfaEnabledAt: ts("mfa_enabled_at"),
  mfaLastStep: bigint("mfa_last_step", { mode: "number" }),
  mfaRecoveryHashes: text("mfa_recovery_hashes").array().notNull().default([]),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: ts("expires_at").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  userAgent: text("user_agent"),
  mfaPending: boolean("mfa_pending").notNull().default(false),
});

export const userTokens = pgTable("user_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  purpose: text("purpose").$type<"verify_email" | "reset_password">().notNull(),
  tokenHash: text("token_hash").notNull(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const clinics = pgTable("clinics", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  timezone: text("timezone").notNull().default("Europe/Berlin"),
  defaultLocale: text("default_locale").$type<"ar" | "de" | "en">().notNull().default("de"),
  currency: text("currency").notNull().default("EUR"),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  status: text("status").$type<"active" | "suspended">().notNull().default("active"),
  onboardingStep: smallint("onboarding_step").notNull().default(1),
  onboardingCompletedAt: ts("onboarding_completed_at"),
  bookingLeadMinutes: integer("booking_lead_minutes").notNull().default(60),
  bookingHorizonDays: integer("booking_horizon_days").notNull().default(60),
  slotIntervalMinutes: integer("slot_interval_minutes").notNull().default(15),
  /** patient self-service (cancel/move via e-mail link) closes this many hours before the visit */
  cancelNoticeHours: integer("cancel_notice_hours").notNull().default(0),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const permissions = pgTable("permissions", {
  key: text("key").primaryKey(),
  description: text("description").notNull(),
});

export const roles = pgTable("roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id"),
  key: text("key").notNull(),
  name: text("name").notNull(),
  isSystem: boolean("is_system").notNull().default(false),
});

export const rolePermissions = pgTable("role_permissions", {
  roleId: uuid("role_id").notNull(),
  permissionKey: text("permission_key").notNull(),
}, (t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })]);

export const branches = pgTable("branches", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  name: text("name").notNull(),
  address: text("address"),
  city: text("city"),
  phone: text("phone"),
  timezone: text("timezone").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const doctors = pgTable("doctors", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  displayName: text("display_name").notNull(),
  title: text("title"),
  specialty: text("specialty"),
  bio: text("bio"),
  photoUrl: text("photo_url"),
  email: text("email"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  durationMinutes: integer("duration_minutes").notNull(),
  bufferMinutes: integer("buffer_minutes").notNull().default(0),
  priceCents: integer("price_cents"),
  isPublic: boolean("is_public").notNull().default(true),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const doctorServices = pgTable("doctor_services", {
  clinicId: uuid("clinic_id").notNull(),
  doctorId: uuid("doctor_id").notNull(),
  serviceId: uuid("service_id").notNull(),
}, (t) => [primaryKey({ columns: [t.clinicId, t.doctorId, t.serviceId] })]);

export const workingHours = pgTable("working_hours", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  branchId: uuid("branch_id").notNull(),
  doctorId: uuid("doctor_id"),
  weekday: smallint("weekday").notNull(),
  startTime: time("start_time").notNull(),
  endTime: time("end_time").notNull(),
  kind: text("kind").$type<"open" | "break">().notNull().default("open"),
});

export const availabilityExceptions = pgTable("availability_exceptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  branchId: uuid("branch_id"),
  doctorId: uuid("doctor_id"),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  kind: text("kind").$type<"closed" | "open">().notNull().default("closed"),
  reason: text("reason"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const clinicMemberships = pgTable("clinic_memberships", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  userId: uuid("user_id").notNull(),
  roleId: uuid("role_id").notNull(),
  branchIds: uuid("branch_ids").array(),
  doctorId: uuid("doctor_id"),
  status: text("status").$type<"active" | "disabled">().notNull().default("active"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const invitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  email: text("email").notNull(),
  roleId: uuid("role_id").notNull(),
  branchIds: uuid("branch_ids").array(),
  doctorId: uuid("doctor_id"),
  tokenHash: text("token_hash").notNull(),
  invitedBy: uuid("invited_by"),
  expiresAt: ts("expires_at").notNull(),
  acceptedAt: ts("accepted_at"),
  revokedAt: ts("revoked_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id"),
  actorUserId: uuid("actor_user_id"),
  action: text("action").notNull(),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const patients = pgTable("patients", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  dateOfBirth: date("date_of_birth"),
  preferredLocale: text("preferred_locale").$type<"ar" | "de" | "en">().notNull().default("en"),
  consentPrivacyAt: ts("consent_privacy_at"),
  consentMarketing: boolean("consent_marketing").notNull().default(false),
  adminNote: text("admin_note"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
  deletedAt: ts("deleted_at"),
});

export type AppointmentStatus = "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
/** public = clinic website; staff = legacy staff booking; phone / desk = front-desk channel */
export type AppointmentSource = "public" | "staff" | "phone" | "desk";
export const CANCEL_REASONS = ["patient", "clinic", "doctor", "other", "expired"] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];

export const appointments = pgTable("appointments", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  branchId: uuid("branch_id").notNull(),
  doctorId: uuid("doctor_id").notNull(),
  serviceId: uuid("service_id").notNull(),
  patientId: uuid("patient_id").notNull(),
  startsAt: ts("starts_at").notNull(),
  endsAt: ts("ends_at").notNull(),
  blockedUntil: ts("blocked_until").notNull(),
  status: text("status").$type<AppointmentStatus>().notNull().default("confirmed"),
  source: text("source").$type<AppointmentSource>().notNull().default("staff"),
  patientNote: text("patient_note"),
  cancelReason: text("cancel_reason").$type<CancelReason>(),
  cancelNote: text("cancel_note"),
  /** bumped on every change; callers may pass the version they saw to refuse stale writes */
  version: integer("version").notNull().default(1),
  /** client-generated id of the create request: a repeated submit returns the same appointment */
  requestId: uuid("request_id"),
  createdByUserId: uuid("created_by_user_id"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const appointmentEvents = pgTable("appointment_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  appointmentId: uuid("appointment_id").notNull(),
  type: text("type").notNull(),
  actorKind: text("actor_kind").$type<"staff" | "patient" | "system">().notNull(),
  actorUserId: uuid("actor_user_id"),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const appointmentAccessTokens = pgTable("appointment_access_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  clinicId: uuid("clinic_id").notNull(),
  appointmentId: uuid("appointment_id").notNull(),
  expiresAt: ts("expires_at").notNull(),
  revokedAt: ts("revoked_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const websiteConfigs = pgTable("website_configs", {
  clinicId: uuid("clinic_id").primaryKey(),
  templateKey: text("template_key").notNull(),
  theme: jsonb("theme").$type<Record<string, unknown>>().notNull(),
  enabledLocales: text("enabled_locales").array().$type<("ar" | "de" | "en")[]>().notNull(),
  defaultLocale: text("default_locale").$type<"ar" | "de" | "en">().notNull(),
  draftUpdatedAt: ts("draft_updated_at").notNull().defaultNow(),
  publishedVersionId: uuid("published_version_id"),
  publishedAt: ts("published_at"),
});

export const websitePages = pgTable("website_pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  pageKey: text("page_key").notNull(),
  sort: integer("sort").notNull().default(0),
  draftSections: jsonb("draft_sections").$type<unknown[]>().notNull().default([]),
});

export const websiteVersions = pgTable("website_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  versionNumber: integer("version_number").notNull(),
  snapshot: jsonb("snapshot").$type<unknown>().notNull(),
  publishedBy: uuid("published_by"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const clinicDomains = pgTable("clinic_domains", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  hostname: text("hostname").notNull(),
  status: text("status").$type<"pending" | "verified" | "failed">().notNull().default("pending"),
  verificationToken: text("verification_token").notNull(),
  verifiedAt: ts("verified_at"),
  lastCheckedAt: ts("last_checked_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const plans = pgTable("plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").$type<PlanKey>().notNull(),
  name: text("name").notNull(),
  priceCents: integer("price_cents").notNull(),
  currency: text("currency").notNull(),
  interval: text("interval").notNull(),
  sort: integer("sort").notNull(),
  isActive: boolean("is_active").notNull(),
});
export type PlanKey = "starter" | "professional" | "multi_location";

export const planFeatures = pgTable("plan_features", {
  planId: uuid("plan_id").notNull(),
  featureKey: text("feature_key").notNull(),
  enabled: boolean("enabled").notNull(),
  limitValue: integer("limit_value"),
}, (t) => [primaryKey({ columns: [t.planId, t.featureKey] })]);

export type SubscriptionStatus = "trialing" | "active" | "past_due" | "canceled" | "incomplete" | "unpaid";

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  planId: uuid("plan_id").notNull(),
  status: text("status").$type<SubscriptionStatus>().notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  trialEndsAt: ts("trial_ends_at"),
  currentPeriodEnd: ts("current_period_end"),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const invoices = pgTable("invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id").notNull(),
  stripeInvoiceId: text("stripe_invoice_id").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  status: text("status").notNull(),
  hostedInvoiceUrl: text("hosted_invoice_url"),
  periodStart: ts("period_start"),
  periodEnd: ts("period_end"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  type: text("type").notNull(),
  payload: jsonb("payload").notNull(),
  receivedAt: ts("received_at").notNull().defaultNow(),
  processedAt: ts("processed_at"),
  error: text("error"),
});

export type NotificationKind =
  | "appointment_confirmation" | "appointment_cancelled" | "appointment_rescheduled"
  | "appointment_reminder" | "staff_invitation" | "email_verification" | "password_reset" | "newsletter_confirmation";

export const notificationJobs = pgTable("notification_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id"),
  kind: text("kind").$type<NotificationKind>().notNull(),
  appointmentId: uuid("appointment_id"),
  recipientEmail: text("recipient_email").notNull(),
  locale: text("locale").$type<"ar" | "de" | "en">().notNull().default("en"),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  runAt: ts("run_at").notNull().defaultNow(),
  status: text("status").$type<"pending" | "processing" | "sent" | "failed" | "skipped">().notNull().default("pending"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(5),
  lastError: text("last_error"),
  dedupeKey: text("dedupe_key").notNull(),
  lockedAt: ts("locked_at"),
  sentAt: ts("sent_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const notificationLogs = pgTable("notification_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clinicId: uuid("clinic_id"),
  jobId: uuid("job_id").notNull(),
  status: text("status").notNull(),
  providerMessageId: text("provider_message_id"),
  error: text("error"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  resetAt: ts("reset_at").notNull(),
});

/** Partner programme applications from /partners (0009). Platform role only; inserted via submit_partner_application(). */
export const PARTNER_KINDS = ["agency", "it", "consultant", "other"] as const;
export const PARTNER_CLINICS = ["none", "1_5", "6_20", "20_plus"] as const;
export const PARTNER_STATUSES = ["new", "contacted", "accepted", "declined"] as const;
export type PartnerStatus = (typeof PARTNER_STATUSES)[number];
export const partnerApplications = pgTable("partner_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name").notNull(),
  company: text("company").notNull(),
  email: text("email").notNull(),
  website: text("website"),
  kind: text("kind").$type<(typeof PARTNER_KINDS)[number]>().notNull(),
  clinics: text("clinics").$type<(typeof PARTNER_CLINICS)[number]>().notNull(),
  message: text("message"),
  locale: text("locale").notNull(),
  consentAt: ts("consent_at").notNull(),
  status: text("status").$type<PartnerStatus>().notNull().default("new"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Messages from /contact (0010). Platform role only; inserted via submit_contact_message(). */
export const CONTACT_TOPICS = ["sales", "support", "billing", "privacy", "other", "integration", "consultation"] as const;
/** Topics a visitor picks on /contact; integration and consultation come from their own pages. */
export const CONTACT_FORM_TOPICS = ["sales", "support", "billing", "privacy", "other"] as const;
export const TEAM_SIZES = ["1", "2-5", "6-15", "16+"] as const;
export const CALL_TIMES = ["morning", "midday", "afternoon"] as const;
export const CONTACT_STATUSES = ["new", "answered", "closed"] as const;
export type ContactStatus = (typeof CONTACT_STATUSES)[number];
export const contactMessages = pgTable("contact_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  fullName: text("full_name").notNull(),
  email: text("email").notNull(),
  clinic: text("clinic"),
  topic: text("topic").$type<(typeof CONTACT_TOPICS)[number]>().notNull(),
  message: text("message").notNull(),
  locale: text("locale").notNull(),
  userId: uuid("user_id"),
  consentAt: ts("consent_at").notNull(),
  software: text("software"),
  teamSize: text("team_size").$type<(typeof TEAM_SIZES)[number]>(),
  callTime: text("call_time").$type<(typeof CALL_TIMES)[number]>(),
  status: text("status").$type<ContactStatus>().notNull().default("new"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/** Blog newsletter (0012): double opt-in; unsubscribing deletes the row. */
export const NEWSLETTER_STATUSES = ["pending", "confirmed"] as const;
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  locale: text("locale").$type<"ar" | "de" | "en">().notNull(),
  status: text("status").$type<(typeof NEWSLETTER_STATUSES)[number]>().notNull().default("pending"),
  confirmTokenHash: text("confirm_token_hash"),
  confirmExpiresAt: ts("confirm_expires_at"),
  consentAt: ts("consent_at").notNull(),
  confirmedAt: ts("confirmed_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});
