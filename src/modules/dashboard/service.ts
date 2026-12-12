import "server-only";
import { and, asc, count, desc, eq, gte, inArray, isNull, lt, ne, sql, type SQL } from "drizzle-orm";
import { withTenant, type Tx } from "@/lib/db/tenant";
import {
  appointmentEvents, appointments, auditLogs, branches, clinicDomains, clinics, doctorServices, doctors,
  notificationJobs, patients, services, users, websiteConfigs, workingHours,
} from "@/lib/db/schema";
import { localDate, zonedToUtc, addDaysISO } from "@/lib/time";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { appointmentScope, assertCan, can } from "@/modules/rbac/policy";
import { getEntitlements } from "@/modules/billing/entitlements";
import { alertKinds, bucketPerDay, mask, statsBounds, upcomingBounds, type Range } from "./compute";

/**
 * Read-only data of the clinic dashboard (spec 2026-12-12-clinic-dashboard-design.md).
 * Every function checks its permission, runs under RLS (withTenant) and applies the member's appointment scope
 * (a doctor sees only their own calendar, branch-limited members only their branches). No writes.
 */

/** Conditions that limit appointments to the member's scope. */
function scoped(ctx: ClinicContext): SQL[] {
  const s = appointmentScope(ctx);
  const out: SQL[] = [eq(appointments.clinicId, ctx.clinicId)];
  if (s.doctorId) out.push(eq(appointments.doctorId, s.doctorId));
  if (s.branchIds) out.push(inArray(appointments.branchId, [...s.branchIds]));
  return out;
}

const dayBounds = (ctx: ClinicContext, now: Date) => {
  const today = localDate(now, ctx.clinic.timezone);
  return { from: zonedToUtc(today, "00:00", ctx.clinic.timezone), to: zonedToUtc(addDaysISO(today, 1), "00:00", ctx.clinic.timezone) };
};

/** "Maria Müller" → "Maria M.": enough for the front desk, no more. */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)!.charAt(0)}.` : parts[0] ?? "";
}

export async function getTodayCards(ctx: ClinicContext, now = new Date()) {
  assertCan(ctx, "appointments.read");
  const { from, to } = dayBounds(ctx, now);
  return withTenant(ctx, async (tx) => {
    const rows = await tx.select({ status: appointments.status, startsAt: appointments.startsAt })
      .from(appointments).where(and(...scoped(ctx), gte(appointments.startsAt, from), lt(appointments.startsAt, to)));
    const [web] = await tx.select({ n: count() }).from(appointments)
      .where(and(...scoped(ctx), eq(appointments.source, "public"), gte(appointments.createdAt, from), lt(appointments.createdAt, to)));
    const by = (s: string) => rows.filter((r) => r.status === s).length;
    return {
      total: rows.filter((r) => r.status !== "cancelled").length,
      confirmed: by("confirmed"),
      pending: by("pending"),
      cancelled: by("cancelled"),
      upcoming: rows.filter((r) => r.startsAt > now && (r.status === "pending" || r.status === "confirmed")).length,
      fromWebsite: Number(web?.n ?? 0),
    };
  });
}

export async function getUpcoming(ctx: ClinicContext, range: Range, now = new Date(), limit = 7) {
  assertCan(ctx, "appointments.read");
  const { from, to } = upcomingBounds(range, now, ctx.clinic.timezone);
  return withTenant(ctx, async (tx) => {
    const rows = await tx.select({
      id: appointments.id, startsAt: appointments.startsAt, endsAt: appointments.endsAt, status: appointments.status,
      version: appointments.version, source: appointments.source, patientId: appointments.patientId,
      doctorName: doctors.displayName, serviceName: services.name, branchName: branches.name, patientName: patients.fullName,
    })
      .from(appointments)
      .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .innerJoin(branches, eq(branches.id, appointments.branchId))
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .where(and(...scoped(ctx), inArray(appointments.status, ["pending", "confirmed"]), gte(appointments.startsAt, from), lt(appointments.startsAt, to)))
      .orderBy(asc(appointments.startsAt));
    return {
      total: rows.length,
      rows: rows.slice(0, limit).map(({ patientName, ...r }) => ({ ...r, patient: shortName(patientName) })),
    };
  });
}

export type ActivityKind = "booking.created" | "booking.rescheduled" | "booking.cancelled" | "service.created" | "website.published";
export type ActivityEvent = {
  kind: ActivityKind; at: Date;
  actor: { kind: "staff" | "patient" | "system"; name: string | null };
  /** Short patient name + service for bookings, the service name for service.created. */
  label: string | null;
  appointmentId: string | null;
};

const EVENT_KIND: Record<string, ActivityKind> = { created: "booking.created", rescheduled: "booking.rescheduled", cancelled: "booking.cancelled" };

export async function getActivity(ctx: ClinicContext, range: Range, limit = 20): Promise<ActivityEvent[]> {
  assertCan(ctx, "appointments.read");
  const { from } = statsBounds(range, new Date(), ctx.clinic.timezone);
  return withTenant(ctx, async (tx) => {
    const ev = await tx.select({
      type: appointmentEvents.type, at: appointmentEvents.createdAt, actorKind: appointmentEvents.actorKind,
      actorName: users.fullName, appointmentId: appointmentEvents.appointmentId, patientName: patients.fullName, serviceName: services.name,
    })
      .from(appointmentEvents)
      .innerJoin(appointments, eq(appointments.id, appointmentEvents.appointmentId))
      .innerJoin(patients, eq(patients.id, appointments.patientId))
      .innerJoin(services, eq(services.id, appointments.serviceId))
      .leftJoin(users, eq(users.id, appointmentEvents.actorUserId))
      .where(and(...scoped(ctx), eq(appointmentEvents.clinicId, ctx.clinicId), inArray(appointmentEvents.type, Object.keys(EVENT_KIND)), gte(appointmentEvents.createdAt, from)))
      .orderBy(desc(appointmentEvents.createdAt)).limit(limit);
    const out: ActivityEvent[] = ev.map((e) => ({
      kind: EVENT_KIND[e.type]!, at: e.at,
      actor: { kind: e.actorKind, name: e.actorName ?? null },
      label: `${shortName(e.patientName)} · ${e.serviceName}`, appointmentId: e.appointmentId,
    }));
    if (can(ctx, "audit.read")) {
      const au = await tx.select({ action: auditLogs.action, at: auditLogs.createdAt, actorName: users.fullName, metadata: auditLogs.metadata })
        .from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorUserId))
        .where(and(eq(auditLogs.clinicId, ctx.clinicId), inArray(auditLogs.action, ["service.created", "website.published"]), gte(auditLogs.createdAt, from)))
        .orderBy(desc(auditLogs.createdAt)).limit(limit);
      for (const a of au) {
        const meta = (a.metadata ?? {}) as Record<string, unknown>;
        out.push({
          kind: a.action as ActivityKind, at: a.at, actor: { kind: a.actorName ? "staff" : "system", name: a.actorName ?? null },
          label: typeof meta.name === "string" ? meta.name : null, appointmentId: null,
        });
      }
    }
    return out.sort((x, y) => y.at.getTime() - x.at.getTime()).slice(0, limit);
  });
}

async function countDoctorsWithoutHours(tx: Tx, clinicId: string): Promise<number> {
  const [open] = await tx.select({ n: count() }).from(workingHours)
    .innerJoin(branches, eq(branches.id, workingHours.branchId))
    .where(and(eq(workingHours.clinicId, clinicId), isNull(workingHours.doctorId), eq(workingHours.kind, "open"), eq(branches.isActive, true)));
  // With branch opening hours, a doctor without a personal schedule works those hours (availability/engine.ts).
  if (Number(open?.n ?? 0) > 0) return 0;
  const [n] = await tx.select({ n: count() }).from(doctors).where(and(
    eq(doctors.clinicId, clinicId), eq(doctors.isActive, true),
    sql`NOT EXISTS (SELECT 1 FROM working_hours w WHERE w.clinic_id = ${clinicId} AND w.doctor_id = ${doctors.id} AND w.kind = 'open')`,
  ));
  return Number(n?.n ?? 0);
}

export async function getAlerts(ctx: ClinicContext) {
  assertCan(ctx, "settings.manage");
  return withTenant(ctx, async (tx) => {
    const id = ctx.clinicId;
    const [svc] = await tx.select({ n: count() }).from(services).where(and(
      eq(services.clinicId, id), eq(services.isActive, true),
      sql`NOT EXISTS (SELECT 1 FROM doctor_services ds JOIN doctors d ON d.id = ds.doctor_id WHERE ds.clinic_id = ${id} AND ds.service_id = ${services.id} AND d.is_active)`,
    ));
    const [failed] = await tx.select({ n: count() }).from(notificationJobs)
      .where(and(eq(notificationJobs.clinicId, id), eq(notificationJobs.status, "failed"), gte(notificationJobs.createdAt, new Date(Date.now() - 7 * 86_400_000))));
    const [cfg] = await tx.select({ v: websiteConfigs.publishedVersionId }).from(websiteConfigs).where(eq(websiteConfigs.clinicId, id));
    const [cl] = await tx.select({ email: clinics.contactEmail, phone: clinics.contactPhone }).from(clinics).where(eq(clinics.id, id));
    const [dom] = await tx.select({ n: count() }).from(clinicDomains).where(and(eq(clinicDomains.clinicId, id), ne(clinicDomains.status, "verified")));
    return alertKinds({
      doctorNoHours: await countDoctorsWithoutHours(tx, id),
      serviceNoDoctor: Number(svc?.n ?? 0),
      reminderFailed: Number(failed?.n ?? 0),
      websiteIncomplete: !cfg?.v || (!cl?.email && !cl?.phone),
      domainUnverified: Number(dom?.n ?? 0),
    });
  });
}

const BREAKDOWN_PLANS = new Set(["professional", "multi_location"]);

export async function getStats(ctx: ClinicContext, range: Range, now = new Date()) {
  assertCan(ctx, "settings.manage");
  const tz = ctx.clinic.timezone;
  const { from, to, days } = statsBounds(range, now, tz);
  return withTenant(ctx, async (tx) => {
    const rows = await tx.select({ status: appointments.status, startsAt: appointments.startsAt, source: appointments.source, service: services.name })
      .from(appointments).innerJoin(services, eq(services.id, appointments.serviceId))
      .where(and(eq(appointments.clinicId, ctx.clinicId), gte(appointments.startsAt, from), lt(appointments.startsAt, to)));
    const ent = await getEntitlements(tx, ctx.clinicId);
    const group = (key: (r: (typeof rows)[number]) => string) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const breakdown = BREAKDOWN_PLANS.has(ent.planKey);
    return {
      from: days[0]!, to: days.at(-1)!,
      total: rows.length,
      completed: rows.filter((r) => r.status === "completed").length,
      noShow: rows.filter((r) => r.status === "no_show").length,
      cancelled: rows.filter((r) => r.status === "cancelled").length,
      perDay: bucketPerDay(rows.map((r) => r.startsAt), days, tz, localDate(now, tz)),
      byService: breakdown ? group((r) => r.service).map(([name, n]) => ({ name, count: mask(n) })) : undefined,
      bySource: breakdown ? group((r) => r.source).map(([id, n]) => ({ id, count: mask(n) })) : undefined,
      planKey: ent.planKey,
    };
  });
}
