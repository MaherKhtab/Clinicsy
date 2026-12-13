import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Info } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { SitePreview } from "@/components/website-editor-preview";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { can } from "@/modules/rbac/policy";
import { getEditorState, getSiteCatalogue } from "@/modules/website/service";
import { findTemplate, templateSnapshot } from "@/modules/website/templates";
import { pageContext } from "@/app/app/[clinic]/_page";
import { applyTemplateAction } from "@/app/app/[clinic]/actions";

type Props = { params: Promise<{ clinic: string; template: string }> };

/** Full-page preview of one template with the clinic's real data. Read-only: nothing is saved until "use". */
export default async function TemplatePreviewPage({ params }: Props) {
  const p = await params;
  const { slug, ctx, t: tt, i18n, msgs, base } = await pageContext(Promise.resolve(p));
  const t = (key: string) => tt(key as DictKey);
  if (!can(ctx, "website.edit")) return <NoPermission text={t("state.noPermission")} />;
  const tpl = findTemplate(p.template);
  if (!tpl) notFound();

  const [state, site] = await Promise.all([getEditorState(ctx), getSiteCatalogue(ctx)]);
  const snapshot = templateSnapshot(tpl, state.draft);
  // Show the template in the UI language when the site offers it, else in the site's default language.
  const locale = snapshot.enabledLocales.includes(i18n.locale) ? i18n.locale : snapshot.defaultLocale;
  const themesHref = `${base}/website/themes`;
  const name = (tpl.name as Record<string, string>)[i18n.locale] ?? tpl.name.en;

  return (
    <div className="@container text-ink" data-testid="template-preview">
      <Breadcrumbs label={t("site.title")} parent={{ href: themesHref, text: t("site.sec.themes") }} current={name} />
      <header className="mt-2 mb-4 flex flex-wrap items-center gap-3">
        <h1 className="me-auto text-3xl font-semibold">{name}</h1>
        <Link href={themesHref} className={button("quiet", "rounded-full")}><ArrowRight aria-hidden className="size-4 ltr:-scale-x-100" />{t("site.themes.back")}</Link>
        <ActionForm action={applyTemplateAction.bind(null, slug)} messages={msgs} confirm={t("site.themes.warn")} className="">
          <input type="hidden" name="templateKey" value={tpl.key} />
          <SubmitButton className={button("primary", "rounded-full")}>{t("site.themes.use")}</SubmitButton>
        </ActionForm>
      </header>
      <p className="mb-4 flex items-start gap-2 rounded-2xl bg-sky/60 px-4 py-3 text-sm"><Info aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />{t("site.themes.previewNote")}</p>
      <SitePreview site={{ ...site, snapshot }} locale={locale} title={name} />
    </div>
  );
}
