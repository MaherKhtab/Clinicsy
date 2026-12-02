import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withAnon, withPlatform } from "@/lib/db/tenant";
import { PARTNER_CLINICS, PARTNER_KINDS, PARTNER_STATUSES, partnerApplications, type PartnerStatus } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { logger, maskEmail } from "@/lib/logger";
import { rateLimit } from "@/lib/rate-limit";
import { audit } from "@/modules/audit/service";
import { locales } from "@/i18n/config";

/** Applications from one address per hour: enough for a typo and a retry, not for a flood. */
export const PARTNER_RATE = { limit: 5, windowMs: 60 * 60_000 } as const;

const optional = (max: number) => z.string().trim().max(max).transform((v) => v || null).nullable().optional();

export const partnerApplicationSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  company: z.string().trim().min(2).max(160),
  email: z.string().trim().toLowerCase().email().max(254),
  website: optional(300).refine((v) => !v || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v), "invalid_url"),
  kind: z.enum(PARTNER_KINDS),
  clinics: z.enum(PARTNER_CLINICS),
  message: optional(1000),
  locale: z.enum(locales),
  consent: z.literal(true),
  /** Honeypot: hidden from people, filled in by bots. */
  fax: z.string().optional(),
});

/**
 * Saves an application from the public /partners page. Anonymous: the row goes in through the
 * submit_partner_application() SECURITY DEFINER function, the public role can't read the table.
 * A filled honeypot is accepted silently and dropped, so a bot learns nothing.
 */
export async function submitPartnerApplication(input: unknown, meta: { ip: string }): Promise<{ id: string | null }> {
  if (!(await rateLimit(`partner:${meta.ip}`, PARTNER_RATE.limit, PARTNER_RATE.windowMs)).ok) throw new AppError("RATE_LIMITED");
  const a = partnerApplicationSchema.parse(input);
  if (a.fax) {
    logger.info("partner.honeypot");
    return { id: null };
  }
  const id = await withAnon(async (tx) => {
    const res = await tx.execute(sql`SELECT submit_partner_application(${a.fullName}, ${a.company}, ${a.email}, ${a.website ?? null}, ${a.kind}, ${a.clinics}, ${a.message ?? null}, ${a.locale}) AS id`);
    const rows = (Array.isArray(res) ? res : (res as { rows: { id: string }[] }).rows) as { id: string }[];
    return rows[0]?.id ?? null;
  });
  logger.info("partner.applied", { email: maskEmail(a.email), kind: a.kind });
  return { id };
}

/** Newest first, for the platform admin console. */
export async function listPartnerApplications(limit = 100) {
  return withPlatform((tx) => tx.select().from(partnerApplications).orderBy(desc(partnerApplications.createdAt)).limit(limit));
}

export async function setPartnerApplicationStatus(adminUserId: string, id: string, status: unknown) {
  const s = z.enum(PARTNER_STATUSES).parse(status) as PartnerStatus;
  await withPlatform(async (tx) => {
    const [row] = await tx.update(partnerApplications).set({ status: s, updatedAt: new Date() }).where(eq(partnerApplications.id, id)).returning({ id: partnerApplications.id });
    if (!row) throw new AppError("NOT_FOUND");
    await audit(tx, { clinicId: null, actorUserId: adminUserId, action: "admin.partner_status", entityType: "partner_application", entityId: id, metadata: { status: s } });
  });
}
