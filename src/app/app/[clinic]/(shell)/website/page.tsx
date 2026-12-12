import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { NoPermission } from "@/components/ui";
import { button } from "@/components/ui/button";
import { can } from "@/modules/rbac/policy";
import { getEditorState } from "@/modules/website/service";
import { getEntitlements } from "@/modules/billing/entitlements";
import { withTenant } from "@/lib/db/tenant";
import { formatLocal } from "@/lib/time";
import { subdomainUrl } from "@/modules/domains/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { siteGroups } from "@/features/clinic-website/registry";
import { SectionTiles } from "@/features/clinic-website/ui";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { siteStatus } from "../home";
import { LockCard } from "./lock-card";

/** Website hub: four groups of sections; the ones without a backend open as disabled previews. */
export default async function WebsitePage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, base } = await pageContext(params);
  if (!can(ctx, "website.edit")) return <NoPermission text={t("state.noPermission")} />;
  const [state, ent] = await Promise.all([getEditorState(ctx), withTenant(ctx, (tx) => getEntitlements(tx, ctx.clinicId))]);
  const siteOpen = siteStatus(ent, !!state.publishedVersionId) === "open";
  const groups = siteGroups((p) => can(ctx, p));
  return (
    <div className="@container text-ink" data-testid="site-hub">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold">{t("site.title")}</h1>
          <p className="mt-1 max-w-2xl text-muted">{t("site.lead")}</p>
          <p className="mt-2 text-sm text-muted">{state.publishedAt ? t("site.publishedAt", { date: formatLocal(state.publishedAt, ctx.clinic.timezone, i18n.intl) }) : t("web.notPublished")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a className={button("quiet", "rounded-full")} href={`/site/${ctx.clinic.slug}?preview=1`} target="_blank" rel="noreferrer">{t("web.preview")}<ExternalLink aria-hidden className="ms-2 size-4" /></a>
          {state.publishedAt && <a className={button("primary", "rounded-full")} href={subdomainUrl(ctx.clinic.slug)} target="_blank" rel="noreferrer">{t("web.viewLive")}<ExternalLink aria-hidden className="ms-2 size-4" /></a>}
        </div>
      </header>

      <div className="mt-6">
        <LockCard
          open={siteOpen}
          previewHref={`/app/${slug}/website/locked-preview`}
          texts={{
            title: t("lock.title"), lead: t("lock.lead"), status: t(siteOpen ? "home.open" : "home.locked"),
            password: t("lock.password"), show: t("lock.show"), save: t("lock.save"), toggle: t(siteOpen ? "lock.lock" : "lock.activate"),
            preparing: t("lock.preparing"), preview: t("lock.preview"),
          }}
        />
      </div>

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`g-${g.id}`} className="mt-8">
          <div className="mb-3 flex items-baseline gap-3">
            <h2 id={`g-${g.id}`} className="text-xl font-semibold"><Link href={`${base}/website/group/${g.id}`} className="underline-offset-4 hover:underline">{t(`site.group.${g.id}` as DictKey)}</Link></h2>
            <span className="text-sm text-muted">{t("site.sections", { n: g.sections.length })}</span>
          </div>
          <SectionTiles sections={g.sections} base={base} t={(k) => t(k as DictKey)} />
        </section>
      ))}
    </div>
  );
}
