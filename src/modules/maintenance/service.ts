import { and, inArray, isNotNull, lt, or } from "drizzle-orm";
import { withPlatform } from "@/lib/db/tenant";
import {
  appointmentAccessTokens, invitations, notificationJobs, sessions, userTokens, webhookEvents,
} from "@/lib/db/schema";
import { logger } from "@/lib/logger";
import { purgeExpiredRateLimits } from "@/lib/rate-limit";

const DAY = 24 * 60 * 60 * 1000;

/** Retention periods (data minimisation, GDPR Art. 5(1)(e)). */
export const RETENTION = {
  usedOrExpiredUserTokensDays: 7,
  expiredAccessTokensDays: 30,
  closedInvitationsDays: 30,
  finishedNotificationJobsDays: 90, // their notification_logs cascade
  processedWebhookEventsDays: 90,
} as const;

export interface CleanupResult {
  rateLimits: number; sessions: number; userTokens: number; accessTokens: number; invitations: number; notificationJobs: number; webhookEvents: number;
}

/** Idempotent cleanup; safe to run concurrently (plain DELETEs by age). Platform pool only. */
export async function runRetentionCleanup(now = new Date()): Promise<CleanupResult> {
  const ago = (days: number) => new Date(now.getTime() - days * DAY);
  const result = await withPlatform(async (tx) => {
    const s = await tx.delete(sessions).where(lt(sessions.expiresAt, now)).returning({ id: sessions.id });
    const ut = await tx.delete(userTokens).where(and(
      lt(userTokens.createdAt, ago(RETENTION.usedOrExpiredUserTokensDays)),
      or(isNotNull(userTokens.usedAt), lt(userTokens.expiresAt, now)),
    )).returning({ id: userTokens.id });
    const at = await tx.delete(appointmentAccessTokens).where(or(
      lt(appointmentAccessTokens.expiresAt, ago(RETENTION.expiredAccessTokensDays)),
      lt(appointmentAccessTokens.revokedAt, ago(RETENTION.expiredAccessTokensDays)),
    )).returning({ h: appointmentAccessTokens.tokenHash });
    const inv = await tx.delete(invitations).where(and(
      lt(invitations.createdAt, ago(RETENTION.closedInvitationsDays)),
      or(isNotNull(invitations.acceptedAt), isNotNull(invitations.revokedAt), lt(invitations.expiresAt, now)),
    )).returning({ id: invitations.id });
    const nj = await tx.delete(notificationJobs).where(and(
      inArray(notificationJobs.status, ["sent", "skipped", "failed"]),
      lt(notificationJobs.createdAt, ago(RETENTION.finishedNotificationJobsDays)),
    )).returning({ id: notificationJobs.id });
    const we = await tx.delete(webhookEvents).where(and(
      isNotNull(webhookEvents.processedAt), lt(webhookEvents.receivedAt, ago(RETENTION.processedWebhookEventsDays)),
    )).returning({ id: webhookEvents.id });
    return { sessions: s.length, userTokens: ut.length, accessTokens: at.length, invitations: inv.length, notificationJobs: nj.length, webhookEvents: we.length };
  });
  const full = { ...result, rateLimits: await purgeExpiredRateLimits(now) };
  logger.info("maintenance.retention", { ...full });
  return full;
}

