import { and, asc, desc, eq, sql } from "drizzle-orm";
import { withAnon, withTenant, type Tx } from "@/lib/db/tenant";
import { rowsOf } from "@/lib/db/migrate";
import {
  branches, clinics, doctors, doctorServices, services, websiteConfigs, websitePages, websiteVersions, workingHours,
} from "@/lib/db/schema";
import { AppError, notFound } from "@/lib/errors";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { assertActive, assertCan, assertEmailVerified } from "@/modules/rbac/policy";
import { getEntitlements } from "@/modules/billing/entitlements";
import { audit } from "@/modules/audit/service";
import { draftSchema, type WebsiteDraft, type WebsiteSnapshot } from "./sections";
import { getTemplate } from "./templates";

async function readDraft(tx: Tx, clinicId: string) {
  const [cfg] = await tx.select().from(websiteConfigs).where(eq(websiteConfigs.clinicId, clinicId));
  if (!cfg) throw notFound("website");
  const [page] = await tx.select().from(websitePages)
    .where(and(eq(websitePages.clinicId, clinicId), eq(websitePages.pageKey, "home")));
  return { cfg, sections: (page?.draftSections ?? []) as WebsiteDraft["sections"] };
}

export async function getEditorState(ctx: ClinicContext) {
  assertCan(ctx, "website.edit");
  return withTenant(ctx, async (tx) => {
    const { cfg, sections } = await readDraft(tx, ctx.clinicId);
    const versions = await tx.select({ id: websiteVersions.id, versionNumber: websiteVersions.versionNumber, createdAt: websiteVersions.createdAt })
      .from(websiteVersions).where(eq(websiteVersions.clinicId, ctx.clinicId)).orderBy(desc(websiteVersions.versionNumber)).limit(20);
    return {
      templateKey: cfg.templateKey,
      draft: { theme: cfg.theme, enabledLocales: cfg.enabledLocales, defaultLocale: cfg.defaultLocale, sections } as WebsiteDraft,
      draftUpdatedAt: cfg.draftUpdatedAt,
      publishedVersionId: cfg.publishedVersionId,
      publishedAt: cfg.publishedAt,
      versions,
    };
  });
}

/** Saves the draft only. The public site is untouched until publish. */
export async function saveDraft(ctx: ClinicContext, input: unknown) {
  assertCan(ctx, "website.edit");
  assertActive(ctx);
  const draft = draftSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    const ent = await getEntitlements(tx, ctx.clinicId);
    const maxLocales = ent.features.website_locales?.limit ?? 1;
    if (draft.enabledLocales.length > maxLocales) {
      throw new AppError("PLAN_LIMIT", "Plan limit: website_locales", { feature: "website_locales", limit: maxLocales });
    }
    await tx.update(websiteConfigs).set({
      theme: draft.theme, enabledLocales: draft.enabledLocales, defaultLocale: draft.defaultLocale, draftUpdatedAt: new Date(),
    }).where(eq(websiteConfigs.clinicId, ctx.clinicId));
    await tx.insert(websitePages).values({ clinicId: ctx.clinicId, pageKey: "home", draftSections: draft.sections })
      .onConflictDoUpdate({ target: [websitePages.clinicId, websitePages.pageKey], set: { draftSections: draft.sections } });
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "website.draft_saved", metadata: { sections: draft.sections.length } });
  });
}

/** Replace the draft with a template's sections and theme (keeps locale settings). */
export async function applyTemplate(ctx: ClinicContext, templateKey: string) {
  assertCan(ctx, "website.edit");
  assertActive(ctx);
  const tpl = getTemplate(templateKey);
  await withTenant(ctx, async (tx) => {
    await tx.update(websiteConfigs).set({ templateKey: tpl.key, theme: tpl.theme, draftUpdatedAt: new Date() })
      .where(eq(websiteConfigs.clinicId, ctx.clinicId));
    await tx.update(websitePages).set({ draftSections: tpl.sections })
      .where(and(eq(websitePages.clinicId, ctx.clinicId), eq(websitePages.pageKey, "home")));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "website.template_applied", metadata: { templateKey: tpl.key } });
  });
}

/** Validates the draft, freezes it as an immutable version and points the live site at it. */
export async function publish(ctx: ClinicContext) {
  assertCan(ctx, "website.publish");
  assertEmailVerified(ctx);
  assertActive(ctx);
  return withTenant(ctx, async (tx) => {
    // serialise concurrent publishes of one clinic
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`publish:${ctx.clinicId}`}, 0))`);
    const { cfg, sections } = await readDraft(tx, ctx.clinicId);
    const draft = draftSchema.parse({ theme: cfg.theme, enabledLocales: cfg.enabledLocales, defaultLocale: cfg.defaultLocale, sections });
    const [{ max } = { max: 0 }] = await tx.select({ max: sql<number>`coalesce(max(${websiteVersions.versionNumber}), 0)` })
      .from(websiteVersions).where(eq(websiteVersions.clinicId, ctx.clinicId));
    const versionNumber = Number(max) + 1;
    const now = new Date();
    const snapshot: WebsiteSnapshot = { ...draft, templateKey: cfg.templateKey, publishedAt: now.toISOString(), versionNumber };
    const [v] = await tx.insert(websiteVersions).values({ clinicId: ctx.clinicId, versionNumber, snapshot, publishedBy: ctx.userId }).returning();
    await tx.update(websiteConfigs).set({ publishedVersionId: v!.id, publishedAt: now }).where(eq(websiteConfigs.clinicId, ctx.clinicId));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "website.published", entityType: "website_version", entityId: v!.id, metadata: { versionNumber } });
    return { versionId: v!.id, versionNumber };
  });
}

/** Rollback = make an old version live again AND load it into the draft. */
export async function restoreVersion(ctx: ClinicContext, versionId: string) {
  assertCan(ctx, "website.publish");
  assertActive(ctx);
  await withTenant(ctx, async (tx) => {
    const [v] = await tx.select().from(websiteVersions).where(and(eq(websiteVersions.clinicId, ctx.clinicId), eq(websiteVersions.id, versionId)));
    if (!v) throw notFound("version");
    const snap = v.snapshot as WebsiteSnapshot;
    await tx.update(websiteConfigs).set({
      theme: snap.theme, enabledLocales: snap.enabledLocales, defaultLocale: snap.defaultLocale,
      publishedVersionId: v.id, publishedAt: new Date(), draftUpdatedAt: new Date(),
    }).where(eq(websiteConfigs.clinicId, ctx.clinicId));
    await tx.update(websitePages).set({ draftSections: snap.sections })
      .where(and(eq(websitePages.clinicId, ctx.clinicId), eq(websitePages.pageKey, "home")));
    await audit(tx, { clinicId: ctx.clinicId, actorUserId: ctx.userId, action: "website.restored", entityType: "website_version", entityId: v.id });
  });
}

// ---------------------------------------------------------------------------
// Public rendering data (only PUBLISHED content + live catalogue)
// ---------------------------------------------------------------------------
export async function resolveClinicIdByHost(host: string, rootDomain: string): Promise<string | null> {
  const h = host.toLowerCase().split(":")[0]!;
  return withAnon(async (tx) => {
    if (h.endsWith(`.${rootDomain}`)) {
      const slug = h.slice(0, -(rootDomain.length + 1));
      const [c] = await tx.select({ id: clinics.id }).from(clinics).where(eq(clinics.slug, slug)).limit(1);
      return c?.id ?? null;
    }
    const res = await tx.execute(sql`SELECT resolve_clinic_by_host(${h}) AS id`);
    return rowsOf<{ id: string | null }>(res)[0]?.id ?? null;
  });
}

type ClinicRow = typeof clinics.$inferSelect;

function clinicSummary(c: ClinicRow) {
  return { id: c.id, slug: c.slug, name: c.name, currency: c.currency, contactEmail: c.contactEmail, contactPhone: c.contactPhone, timezone: c.timezone };
}

/** The clinic's live, public catalogue (active branches, public services, active doctors, branch hours). */
async function loadCatalogue(tx: Tx, clinic: ClinicRow) {
  const clinicId = clinic.id;
  const branchRows = await tx.select().from(branches).where(and(eq(branches.clinicId, clinicId), eq(branches.isActive, true))).orderBy(asc(branches.createdAt));
  const serviceRows = await tx.select().from(services)
    .where(and(eq(services.clinicId, clinicId), eq(services.isActive, true), eq(services.isPublic, true))).orderBy(asc(services.name));
  const doctorRows = await tx.select({ id: doctors.id, displayName: doctors.displayName, title: doctors.title, specialty: doctors.specialty, bio: doctors.bio, photoUrl: doctors.photoUrl })
    .from(doctors).where(and(eq(doctors.clinicId, clinicId), eq(doctors.isActive, true))).orderBy(asc(doctors.displayName));
  const links = await tx.select().from(doctorServices).where(eq(doctorServices.clinicId, clinicId));
  const hours = await tx.select().from(workingHours).where(eq(workingHours.clinicId, clinicId));
  return {
    clinic: clinicSummary(clinic),
    catalogue: {
      branches: branchRows.map((b) => ({ id: b.id, name: b.name, address: b.address, city: b.city, phone: b.phone, timezone: b.timezone })),
      services: serviceRows.map((s) => ({
        id: s.id, name: s.name, description: s.description, durationMinutes: s.durationMinutes, priceCents: s.priceCents,
        doctorIds: links.filter((l) => l.serviceId === s.id).map((l) => l.doctorId),
      })),
      doctors: doctorRows,
      branchHours: hours.filter((h) => h.doctorId === null).map((h) => ({ branchId: h.branchId, weekday: h.weekday, startTime: h.startTime.slice(0, 5), endTime: h.endTime.slice(0, 5), kind: h.kind })),
    },
  };
}
export type SiteBase = Awaited<ReturnType<typeof loadCatalogue>>;

/** Clinic + live catalogue for in-app previews (template preview, live editor), whatever the publish state. */
export async function getSiteCatalogue(ctx: ClinicContext): Promise<SiteBase> {
  assertCan(ctx, "website.edit");
  return withTenant(ctx, async (tx) => {
    const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, ctx.clinicId));
    if (!clinic) throw notFound("clinic");
    return loadCatalogue(tx, clinic);
  });
}

export async function getPublicSite(clinicId: string, opts: { preview?: ClinicContext } = {}) {
  return withTenant({ clinicId }, async (tx) => {
    const [clinic] = await tx.select().from(clinics).where(eq(clinics.id, clinicId));
    if (!clinic || clinic.status !== "active") return null;
    let snapshot: WebsiteSnapshot | null = null;
    if (opts.preview) {
      const { cfg, sections } = await readDraft(tx, clinicId);
      snapshot = { theme: cfg.theme as WebsiteSnapshot["theme"], enabledLocales: cfg.enabledLocales, defaultLocale: cfg.defaultLocale, sections, templateKey: cfg.templateKey, publishedAt: new Date().toISOString(), versionNumber: 0 };
    } else {
      const [row] = await tx.select({ snapshot: websiteVersions.snapshot }).from(websiteConfigs)
        .innerJoin(websiteVersions, eq(websiteVersions.id, websiteConfigs.publishedVersionId))
        .where(eq(websiteConfigs.clinicId, clinicId));
      snapshot = (row?.snapshot as WebsiteSnapshot) ?? null;
    }
    if (!snapshot) return { clinic: clinicSummary(clinic), snapshot: null, catalogue: null };
    const base = await loadCatalogue(tx, clinic);
    return { clinic: base.clinic, snapshot: snapshot as WebsiteSnapshot | null, catalogue: base.catalogue as SiteBase["catalogue"] | null };
  });
}
export type PublicSite = NonNullable<Awaited<ReturnType<typeof getPublicSite>>>;
