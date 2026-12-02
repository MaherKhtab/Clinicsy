import { createHmac, timingSafeEqual } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { locales } from "@/i18n/config";
import { newsletterSubscribers } from "@/lib/db/schema";
import { withPlatform } from "@/lib/db/tenant";
import { generateToken, hashToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { logger, maskEmail } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { RETENTION } from "@/modules/maintenance/service";
import { enqueueNotification } from "@/modules/notifications/queue";

/** Subscribe requests per connection per hour, and confirmation emails per address per day. */
export const NEWSLETTER_RATE = { ip: { limit: 5, windowMs: 60 * 60_000 }, email: { limit: 3, windowMs: 24 * 60 * 60_000 } } as const;
/** An unconfirmed sign-up is deleted when its link expires (maintenance cleanup). */
export const CONFIRM_TTL_MS = RETENTION.unconfirmedNewsletterDays * 24 * 60 * 60_000;

export const subscribeSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  locale: z.enum(locales),
  consent: z.literal(true),
  /** Honeypot: hidden from people, filled in by bots. */
  fax: z.string().optional(),
});

/**
 * Double opt-in, step 1. Always answers the same way, so the form never reveals whether an address is
 * already on the list. A new or still-pending address gets a fresh confirmation link (outbox, same
 * transaction); a confirmed one gets nothing.
 */
export async function subscribe(input: unknown, meta: { ip: string }): Promise<void> {
  const m = subscribeSchema.parse(input);
  if (m.fax) {
    logger.info("newsletter.honeypot");
    return;
  }
  if (!(await rateLimit(`newsletter:ip:${meta.ip}`, NEWSLETTER_RATE.ip.limit, NEWSLETTER_RATE.ip.windowMs)).ok) throw new AppError("RATE_LIMITED");
  // Per-address limit is silent: answering differently would reveal that someone asked before.
  if (!(await rateLimit(`newsletter:email:${m.email}`, NEWSLETTER_RATE.email.limit, NEWSLETTER_RATE.email.windowMs)).ok) return;

  const token = generateToken();
  const tokenHash = hashToken(token);
  const now = new Date();
  await withPlatform(async (tx) => {
    const [existing] = await tx.select().from(newsletterSubscribers).where(eq(newsletterSubscribers.email, m.email));
    if (existing?.status === "confirmed") return;
    const values = { locale: m.locale, confirmTokenHash: tokenHash, confirmExpiresAt: new Date(now.getTime() + CONFIRM_TTL_MS), consentAt: now, updatedAt: now };
    if (existing) await tx.update(newsletterSubscribers).set(values).where(eq(newsletterSubscribers.id, existing.id));
    else await tx.insert(newsletterSubscribers).values({ email: m.email, status: "pending", ...values });
    await enqueueNotification(tx, {
      clinicId: null, kind: "newsletter_confirmation", recipientEmail: m.email, locale: m.locale,
      payload: { url: `${env().APP_URL}/resources/blog/confirm?token=${token}` },
      dedupeKey: `newsletter:${tokenHash.slice(0, 24)}`,
    });
  });
  logger.info("newsletter.requested", { email: maskEmail(m.email) });
}

/** Double opt-in, step 2 (a button on the confirm page, so link scanners can't confirm for the person). */
export async function confirmSubscription(token: unknown): Promise<boolean> {
  const t = z.string().min(20).max(200).safeParse(token);
  if (!t.success) return false;
  const now = new Date();
  const rows = await withPlatform((tx) =>
    tx.update(newsletterSubscribers)
      .set({ status: "confirmed", confirmedAt: now, confirmTokenHash: null, confirmExpiresAt: null, updatedAt: now })
      .where(and(eq(newsletterSubscribers.confirmTokenHash, hashToken(t.data)), eq(newsletterSubscribers.status, "pending"), gt(newsletterSubscribers.confirmExpiresAt, now)))
      .returning({ id: newsletterSubscribers.id }),
  );
  if (rows.length) logger.info("newsletter.confirmed");
  return rows.length > 0;
}

/**
 * Unsubscribe links are signed, not stored: HMAC of the subscriber id, so a link can be put in any
 * newsletter sent later and still works, and nobody can unsubscribe someone else by guessing.
 */
export function unsubscribeSignature(id: string) {
  return createHmac("sha256", env().SESSION_SECRET).update(`newsletter-unsubscribe:${id}`).digest("base64url");
}

export function unsubscribeUrl(id: string) {
  return `${env().APP_URL}/resources/blog/unsubscribe?id=${id}&sig=${unsubscribeSignature(id)}`;
}

export function validUnsubscribe(id: unknown, sig: unknown): id is string {
  if (typeof id !== "string" || typeof sig !== "string" || !z.uuid().safeParse(id).success) return false;
  const a = Buffer.from(unsubscribeSignature(id));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Removes the address completely; nothing is kept after unsubscribing. */
export async function unsubscribe(id: unknown, sig: unknown): Promise<boolean> {
  if (!validUnsubscribe(id, sig)) return false;
  await withPlatform((tx) => tx.delete(newsletterSubscribers).where(eq(newsletterSubscribers.id, id)));
  logger.info("newsletter.unsubscribed");
  return true;
}

/** Confirmed subscribers, newest first, for /admin (with each one's unsubscribe link for manual sending). */
export async function listSubscribers(limit = 500) {
  const rows = await withPlatform((tx) => tx.select().from(newsletterSubscribers).orderBy(desc(newsletterSubscribers.createdAt)).limit(limit));
  return rows.map((r) => ({ ...r, unsubscribeUrl: r.status === "confirmed" ? unsubscribeUrl(r.id) : null }));
}
