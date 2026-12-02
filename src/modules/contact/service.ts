import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withAnon, withPlatform } from "@/lib/db/tenant";
import { CALL_TIMES, CONTACT_STATUSES, CONTACT_TOPICS, TEAM_SIZES, contactMessages, type ContactStatus } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { logger, maskEmail } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/modules/audit/service";
import { locales } from "@/i18n/config";

/** Messages from one address per hour. */
export const CONTACT_RATE = { limit: 5, windowMs: 60 * 60_000 } as const;

const always = () => true;

export const contactMessageSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  clinic: z.string().trim().max(160).transform((v) => v || null).nullable().optional(),
  topic: z.enum(CONTACT_TOPICS),
  message: z.string().trim().min(10).max(2000),
  locale: z.enum(locales),
  consent: z.literal(true),
  /** /services/integration: the system to connect. Required for that topic. */
  software: z.string().trim().max(160).transform((v) => v || null).nullable().optional(),
  /** /services/consultations: team size and preferred time of day. Required for that topic. */
  teamSize: z.enum(TEAM_SIZES).optional(),
  callTime: z.enum(CALL_TIMES).optional(),
  /** Honeypot: hidden from people, filled in by bots. */
  fax: z.string().optional(),
})
  // These run even when other fields fail, so the form shows every missing answer at once.
  .refine((m) => m?.topic !== "integration" || (m.software?.length ?? 0) >= 2, { path: ["software"], message: "required", when: always })
  .refine((m) => m?.topic !== "consultation" || Boolean(m.teamSize), { path: ["teamSize"], message: "required", when: always })
  .refine((m) => m?.topic !== "consultation" || Boolean(m.callTime), { path: ["callTime"], message: "required", when: always });

/**
 * Saves a message from /contact, /support, /services/integration or /services/consultations through submit_contact_message() (the public role
 * can't read the table). `userId` comes from the server session when the sender is signed in, never from the form.
 */
export async function submitContactMessage(input: unknown, meta: { ip: string; userId?: string | null }): Promise<{ id: string | null }> {
  // Checked first, so a form with mistakes doesn't use up the sender's allowance.
  const m = contactMessageSchema.parse(input);
  if (m.fax) {
    logger.info("contact.honeypot");
    return { id: null };
  }
  if (!(await rateLimit(`contact:${meta.ip}`, CONTACT_RATE.limit, CONTACT_RATE.windowMs)).ok) throw new AppError("RATE_LIMITED");
  const id = await withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT submit_contact_message(${m.fullName}, ${m.email}, ${m.clinic ?? null}, ${m.topic}, ${m.message}, ${m.locale}, ${meta.userId ?? null}::uuid, ${m.topic === "integration" ? m.software! : null}, ${m.topic === "consultation" ? m.teamSize! : null}, ${m.topic === "consultation" ? m.callTime! : null}) AS id`);
    const rows = (Array.isArray(res) ? res : (res as { rows: { id: string }[] }).rows) as { id: string }[];
    return rows[0]?.id ?? null;
  });
  logger.info("contact.received", { email: maskEmail(m.email), topic: m.topic });
  return { id };
}

/** Newest first, for the platform admin console. */
export async function listContactMessages(limit = 100, topic?: (typeof CONTACT_TOPICS)[number]) {
  return withPlatform((tx) => tx.select().from(contactMessages).where(topic ? eq(contactMessages.topic, topic) : undefined).orderBy(desc(contactMessages.createdAt)).limit(limit));
}

export async function setContactMessageStatus(adminUserId: string, id: string, status: unknown) {
  const s = z.enum(CONTACT_STATUSES).parse(status) as ContactStatus;
  await withPlatform(async (tx) => {
    const [row] = await tx.update(contactMessages).set({ status: s, updatedAt: new Date() }).where(eq(contactMessages.id, id)).returning({ id: contactMessages.id });
    if (!row) throw new AppError("NOT_FOUND");
    await audit(tx, { clinicId: null, actorUserId: adminUserId, action: "admin.contact_status", entityType: "contact_message", entityId: id, metadata: { status: s } });
  });
}
