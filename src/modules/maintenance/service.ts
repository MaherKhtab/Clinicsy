import { and, eq, inArray, isNotNull, lt, or } from "drizzle-orm";
import { withPlatform } from "@/lib/db/tenant";
import {
  appointmentAccessTokens, contactMessages, invitations, newsletterSubscribers, notificationJobs, partnerApplications, sessions, userTokens, webhookEvents,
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
  declinedPartnerApplicationsDays: 180,
  closedContactMessagesDays: 180,
  unconfirmedNewsletterDays: 7, // the confirmation link's lifetime (modules/newsletter)
} as const;

export interface CleanupResult {
  rateLimits: number; sessions: number; userTokens: number; accessTokens: number; invitations: number; notificationJobs: number; webhookEvents: number; partnerApplications: number; contactMessages: number; newsletterPending: number;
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
    const pa = await tx.delete(partnerApplications).where(and(
      eq(partnerApplications.status, "declined"), lt(partnerApplications.updatedAt, ago(RETENTION.declinedPartnerApplicationsDays)),
    )).returning({ id: partnerApplications.id });
    const cm = await tx.delete(contactMessages).where(and(
      inArray(contactMessages.status, ["answered", "closed"]), lt(contactMessages.updatedAt, ago(RETENTION.closedContactMessagesDays)),
    )).returning({ id: contactMessages.id });
    // Never confirmed and the link has expired: the address was never really subscribed.
    const nl = await tx.delete(newsletterSubscribers).where(and(
      eq(newsletterSubscribers.status, "pending"), lt(newsletterSubscribers.confirmExpiresAt, now),
    )).returning({ id: newsletterSubscribers.id });
    return { sessions: s.length, userTokens: ut.length, accessTokens: at.length, invitations: inv.length, notificationJobs: nj.length, webhookEvents: we.length, partnerApplications: pa.length, contactMessages: cm.length, newsletterPending: nl.length };
  });
  const full = { ...result, rateLimits: await purgeExpiredRateLimits(now) };
  logger.info("maintenance.retention", { ...full });
  return full;
}

