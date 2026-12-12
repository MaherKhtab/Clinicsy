import { notFound } from "next/navigation";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { can } from "@/modules/rbac/policy";
import { pageContext } from "@/app/app/[clinic]/_page";
import { isSiteGroup, siteGroups } from "@/features/clinic-website/registry";
import { SectionTiles } from "@/features/clinic-website/ui";

/** One group of the website hub (management, design, content, domain & SEO) on its own page, opened from the sidebar. */
export default async function WebsiteGroupPage({ params }: { params: Promise<{ clinic: string; group: string }> }) {
  const p = await params;
  if (!isSiteGroup(p.group)) notFound();
  const { ctx, t: tt, base } = await pageContext(Promise.resolve(p));
  const t = (key: string, vars?: Record<string, string | number>) => tt(key as DictKey, vars);
  if (!can(ctx, "website.edit")) return <NoPermission text={t("state.noPermission")} />;
  const group = siteGroups((x) => can(ctx, x)).find((g) => g.id === p.group)!;
  const ready = group.sections.filter((s) => s.ready).length;
  return (
    <div className="@container text-ink" data-testid={`site-group-${group.id}`}>
      <Breadcrumbs label={t("site.title")} parent={{ href: `${base}/website`, text: t("site.title") }} current={t(`site.group.${group.id}`)} />
      <header className="mt-2 mb-6">
        <h1 className="text-3xl font-semibold">{t(`site.group.${group.id}`)}</h1>
        <p className="mt-1 max-w-2xl text-muted">{t(`site.group.${group.id}.desc`)}</p>
        <p className="mt-2 text-sm text-muted">{t("site.groupCount", { n: group.sections.length, ready })}</p>
      </header>
      <SectionTiles sections={group.sections} base={base} t={t} />
    </div>
  );
}
