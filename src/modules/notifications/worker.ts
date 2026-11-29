import { and, asc, eq, inArray, lt, lte, or, sql } from "drizzle-orm";
import { withPlatform, type Tx } from "@/lib/db/tenant";
import {
  appointments, branches, clinics, doctors, notificationJobs, notificationLogs, services,
} from "@/lib/db/schema";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { formatLocal } from "@/lib/time";
import { getEntitlements } from "@/modules/billing/entitlements";
import { issueAccessToken } from "@/modules/appointments/service";
import { renderEmail, type EmailVars } from "./templates";
import { getEmailProvider, type EmailProvider } from "./provider";

type Job = typeof notificationJobs.$inferSelect;
const STALE_LOCK_MS = 10 * 60_000;

export function backoffMs(attempt: number) {
  // 1m, 2m, 4m, 8m, ... capped at 1h
  return Math.min(60_000 * 2 ** Math.max(0, attempt - 1), 60 * 60_000);
}

/** Atomically claims due jobs; SKIP LOCKED lets several workers run safely in parallel. */
async function claim(limit: number, now: Date): Promise<Job[]> {
  return withPlatform(async (tx) => {
    const due = await tx.select({ id: notificationJobs.id }).from(notificationJobs)
      .where(or(
        and(eq(notificationJobs.status, "pending"), lte(notificationJobs.runAt, now)),
        and(eq(notificationJobs.status, "processing"), lt(notificationJobs.lockedAt, new Date(now.getTime() - STALE_LOCK_MS))),
      ))
      .orderBy(asc(notificationJobs.runAt)).limit(limit).for("update", { skipLocked: true });
    if (due.length === 0) return [];
    return tx.update(notificationJobs)
      .set({ status: "processing", lockedAt: now, attempts: sql`${notificationJobs.attempts} + 1` })
      .where(inArray(notificationJobs.id, due.map((d) => d.id))).returning();
  });
}

/** Builds the message, or returns a skip reason when the job no longer makes sense. */
async function build(tx: Tx, job: Job): Promise<{ skip: string } | { vars: EmailVars }> {
  if (!job.appointmentId) return { vars: { url: String(job.payload.url ?? ""), clinicName: String(job.payload.clinicName ?? "") } };
  const [row] = await tx.select({
    appt: appointments, clinicName: clinics.name, clinicStatus: clinics.status, serviceName: services.name, doctorName: doctors.displayName,
    branchName: branches.name, address: branches.address, tz: branches.timezone,
  }).from(appointments)
    .innerJoin(clinics, eq(clinics.id, appointments.clinicId))
    .innerJoin(services, eq(services.id, appointments.serviceId))
    .innerJoin(doctors, eq(doctors.id, appointments.doctorId))
    .innerJoin(branches, eq(branches.id, appointments.branchId))
    .where(eq(appointments.id, job.appointmentId));
  if (!row) return { skip: "appointment_missing" };
  const scheduledFor = String(job.payload.startsAt ?? "");
  const vars: EmailVars = {
    clinicName: row.clinicName, serviceName: row.serviceName, doctorName: row.doctorName, branchName: row.branchName,
    address: row.address, when: formatLocal(new Date(scheduledFor || row.appt.startsAt), row.tz, job.locale, { dateStyle: "full", timeStyle: "short" }),
  };
  if (job.kind === "appointment_cancelled") return { vars };
  if (!["pending", "confirmed"].includes(row.appt.status)) return { skip: "appointment_not_active" };
  if (row.appt.startsAt.toISOString() !== scheduledFor) return { skip: "superseded_by_reschedule" };
  if (job.kind === "appointment_reminder") {
    const ent = await getEntitlements(tx, row.appt.clinicId);
    if (!ent.features.email_reminders?.enabled) return { skip: "reminders_not_in_plan" };
    if (row.appt.startsAt.getTime() <= Date.now()) return { skip: "appointment_in_past" };
  }
  const token = await issueAccessToken(tx, row.appt.clinicId, row.appt.id, row.appt.startsAt);
  vars.manageUrl = `${env().APP_URL}/manage/${token}`;
  return { vars };
}

export interface WorkerResult { claimed: number; sent: number; skipped: number; retried: number; failed: number }

export async function processDueNotifications(opts: { limit?: number; now?: Date; provider?: EmailProvider } = {}): Promise<WorkerResult> {
  const now = opts.now ?? new Date();
  const provider = opts.provider ?? getEmailProvider();
  const jobs = await claim(opts.limit ?? 25, now);
  const result: WorkerResult = { claimed: jobs.length, sent: 0, skipped: 0, retried: 0, failed: 0 };

  for (const job of jobs) {
    try {
      // The token issued in build() and the "sent" mark commit only if delivery succeeded.
      await withPlatform(async (tx) => {
        const built = await build(tx, job);
        if ("skip" in built) {
          await tx.update(notificationJobs).set({ status: "skipped", lastError: built.skip, lockedAt: null }).where(eq(notificationJobs.id, job.id));
          await tx.insert(notificationLogs).values({ clinicId: job.clinicId, jobId: job.id, status: "skipped", error: built.skip });
          result.skipped++;
          return;
        }
        const email = renderEmail(job.kind, job.locale, built.vars);
        const sent = await provider.send({ to: job.recipientEmail, ...email });
        await tx.update(notificationJobs).set({ status: "sent", sentAt: new Date(), lockedAt: null, lastError: null }).where(eq(notificationJobs.id, job.id));
        await tx.insert(notificationLogs).values({ clinicId: job.clinicId, jobId: job.id, status: "sent", providerMessageId: sent.id });
        result.sent++;
      });
    } catch (e) {
      const message = e instanceof Error ? e.message.slice(0, 500) : "unknown_error";
      const final = job.attempts >= job.maxAttempts;
      await withPlatform(async (tx) => {
        await tx.update(notificationJobs).set({
          status: final ? "failed" : "pending", lastError: message, lockedAt: null,
          runAt: final ? job.runAt : new Date(Date.now() + backoffMs(job.attempts)),
        }).where(eq(notificationJobs.id, job.id));
        await tx.insert(notificationLogs).values({ clinicId: job.clinicId, jobId: job.id, status: final ? "failed" : "retry", error: message });
      });
      logger.warn("notification.failed", { jobId: job.id, kind: job.kind, attempt: job.attempts, final, error: message });
      if (final) result.failed++; else result.retried++;
    }
  }
  return result;
}
