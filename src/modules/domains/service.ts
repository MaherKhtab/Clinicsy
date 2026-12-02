import { resolveTxt } from "node:dns/promises";
import { and, count, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { withTenant } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import { clinicDomains } from "@/lib/db/schema";
import { AppError, notFound, pgErrorCode, PG } from "@/lib/errors";
import { env } from "@/lib/env";
import { randomCode } from "@/lib/crypto";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertCan, assertEmailVerified } from "@/modules/rbac/policy";
import { assertWithinLimit } from "@/modules/billing/entitlements";
import { audit } from "@/modules/audit/service";

export const hostnameSchema = z.string().trim().toLowerCase().max(253)
  .regex(/^(?=.{4,253}$)(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$/, "invalid_hostname");

export const VERIFY_PREFIX = "_clinicsy-verify";

export function subdomainUrl(slug: string) {
  const { ROOT_DOMAIN, APP_URL } = env();
  if (ROOT_DOMAIN === "localhost") return `${APP_URL}/site/${slug}`;
  return `https://${slug}.${ROOT_DOMAIN}`;
}

export async function listDomains(ctx: ClinicContext) {
  assertCan(ctx, "website.publish");
  return withTenant(ctx, (tx) => tx.select().from(clinicDomains).where(eq(clinicDomains.clinicId, ctx.clinicId)));
}

export async function addDomain(ctx: ClinicContext, hostnameInput: string) {
  assertCan(ctx, "website.publish");
  assertActive(ctx);
  assertEmailVerified(ctx);
  const hostname = hostnameSchema.parse(hostnameInput);
  if (hostname === env().ROOT_DOMAIN || hostname.endsWith(`.${env().ROOT_DOMAIN}`)) throw new AppError("VALIDATION", "platform_domain_not_allowed");
  try {
    return await withTenant(ctx, async (tx) => {
      const taken = rowsOf<{ t: boolean }>(await tx.execute(sql`SELECT hostname_taken(${hostname}) AS t`))[0]?.t;
      if (taken) throw new AppError("CONFLICT", "hostname_taken");
      const [{ n } = { n: 0 }] = await tx.select({ n: count() }).from(clinicDomains).where(eq(clinicDomains.clinicId, ctx.clinicId));
      await assertWithinLimit(tx, ctx.clinicId, "custom_domain", Number(n));
      const [d] = await tx.insert(clinicDomains).values({ clinicId: ctx.clinicId, hostname, verificationToken: `clinicsy-${randomCode(32)}` }).returning();
      await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "domain.added", entityType: "domain", entityId: d!.id, metadata: { hostname } });
      return d!;
    });
  } catch (e) {
    if (pgErrorCode(e) === PG.UNIQUE) throw new AppError("CONFLICT", "hostname_taken");
    throw e;
  }
}

export type TxtResolver = (name: string) => Promise<string[][]>;

/** Ownership proof: TXT record `_clinicsy-verify.<host>` must contain the verification token. */
export async function verifyDomain(ctx: ClinicContext, domainId: string, resolver: TxtResolver = resolveTxt) {
  assertCan(ctx, "website.publish");
  assertActive(ctx);
  const domain = await withTenant(ctx, async (tx) => {
    const [d] = await tx.select().from(clinicDomains).where(and(eq(clinicDomains.clinicId, ctx.clinicId), eq(clinicDomains.id, domainId)));
    return d;
  });
  if (!domain) throw notFound("domain");
  let ok = false;
  try {
    const records = await resolver(`${VERIFY_PREFIX}.${domain.hostname}`);
    ok = records.some((chunks) => chunks.join("") === domain.verificationToken);
  } catch {
    ok = false;
  }
  await withTenant(ctx, async (tx) => {
    await tx.update(clinicDomains).set({
      status: ok ? "verified" : "failed", lastCheckedAt: new Date(), verifiedAt: ok ? new Date() : null,
    }).where(eq(clinicDomains.id, domainId));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: ok ? "domain.verified" : "domain.verification_failed", entityType: "domain", entityId: domainId });
  });
  return ok;
}

export async function removeDomain(ctx: ClinicContext, domainId: string) {
  assertCan(ctx, "website.publish");
  await withTenant(ctx, async (tx) => {
    await tx.delete(clinicDomains).where(and(eq(clinicDomains.clinicId, ctx.clinicId), eq(clinicDomains.id, domainId)));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "domain.removed", entityType: "domain", entityId: domainId });
  });
}
