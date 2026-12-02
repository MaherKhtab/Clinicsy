import type { Tx } from "@/lib/db/tenant";
import { notificationJobs, type NotificationKind } from "@/lib/db/schema";

export interface EnqueueInput {
  clinicId: string | null;
  kind: NotificationKind;
  recipientEmail: string;
  locale: "ar" | "de" | "en";
  payload?: Record<string, unknown>;
  runAt?: Date;
  appointmentId?: string | null;
  /** Unique key: re-enqueueing the same logical message is a no-op (idempotent producers). */
  dedupeKey: string;
}

/**
 * Transactional outbox: jobs are written in the SAME transaction as the business change, so a
 * notification exists iff the change committed. The worker delivers them later with retries.
 */
export async function enqueueNotification(tx: Tx, job: EnqueueInput) {
  await tx
    .insert(notificationJobs)
    .values({
      clinicId: job.clinicId,
      kind: job.kind,
      recipientEmail: job.recipientEmail,
      locale: job.locale,
      payload: job.payload ?? {},
      runAt: job.runAt ?? new Date(),
      appointmentId: job.appointmentId ?? null,
      dedupeKey: job.dedupeKey,
    })
    .onConflictDoNothing({ target: notificationJobs.dedupeKey });
}

export const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;
