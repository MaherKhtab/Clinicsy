import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { WebsiteEditor, type SectionHelp } from "@/components/website-editor";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { withTenant } from "@/lib/db/tenant";
import { formatLocal, formatMoney } from "@/lib/time";
import { getEntitlements } from "@/modules/billing/entitlements";
import { listBranches } from "@/modules/branches/service";
import { getClinicSettings } from "@/modules/clinics/service";
import { listDoctors } from "@/modules/doctors/service";
import { can } from "@/modules/rbac/policy";
import { listServices } from "@/modules/services/service";
import { SECTION_TYPES } from "@/modules/website/sections";
import { getEditorState, getSiteCatalogue } from "@/modules/website/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { applyTemplateAction, publishAction, restoreVersionAction, saveDraftAction, themeAction } from "@/app/app/[clinic]/actions";
import DomainsPage from "../../domains/page";
import { findSiteSection } from "@/features/clinic-website/registry";
import { PLACEHOLDER_FIELDS, SECTION_GUIDE } from "@/features/clinic-website/section-guide";
import { SOON } from "@/features/clinic-website/soon";
import { ColorsSection, CustomSection, DoctorsSection, InfoSection, ItemsSection, ServicesSection, ThemesSection } from "@/features/clinic-website/sections";
import { Panel, ReadyPill, SITE_ICONS, SoonForm, SoonPill } from "@/features/clinic-website/ui";

type Props = { params: Promise<{ clinic: string; section: string }> };

/** One section of the website hub: a working page on the real backend, or a disabled preview ("قيد التجهيز"). */
export default async function WebsiteSectionPage({ params }: Props) {
  const p = await params;
  const sec = findSiteSection(p.section);
  if (!sec) notFound();
  const { slug, ctx, t: tt, i18n, msgs, base } = await pageContext(Promise.resolve(p));
  const t = (key: string, vars?: Record<string, string | number>) => tt(key as DictKey, vars);
  if (!can(ctx, "website.edit") || !can(ctx, sec.perm)) return <NoPermission text={t("state.noPermission")} />;
  const Icon = SITE_ICONS[sec.id];
  const editorHref = `${base}/website/editor`;

  const header = (
    <>
      <Breadcrumbs label={t("site.title")} parent={{ href: `${base}/website/group/${sec.group}`, text: t(`site.group.${sec.group}`) }} current={t(`site.sec.${sec.id}`)} />
      <header className="mt-2 mb-6 flex items-start gap-4">
        <span className={sec.ready ? "grid size-12 shrink-0 place-items-center rounded-2xl bg-sky text-primary" : "grid size-12 shrink-0 place-items-center rounded-2xl bg-ground text-muted"}><Icon aria-hidden className="size-6" /></span>
        <div className="min-w-0">
          <p className="text-sm text-muted">{t(`site.group.${sec.group}`)}</p>
          <h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold">{t(`site.sec.${sec.id}`)}{sec.ready ? <ReadyPill text={t("site.ready")} /> : <SoonPill text={t("site.soon")} />}</h1>
          <p className="mt-1 text-muted">{t(`site.sec.${sec.id}.desc`)}</p>
        </div>
      </header>
    </>
  );
  const page = (body: React.ReactNode) => <div className="@container text-ink" data-testid={`site-${sec.id}`}>{header}{body}</div>;

  if (sec.id === "domains") return <div className="@container text-ink" data-testid="site-domains"><Breadcrumbs label={t("site.title")} parent={{ href: `${base}/website/group/domain`, text: t("site.group.domain") }} current={t("site.sec.domains")} /><DomainsPage params={Promise.resolve({ clinic: slug })} /></div>;

  const spec = SOON[sec.id];
  if (!sec.ready && spec) return page(<SoonForm spec={spec} label={(k) => t(`site.${k}`)} note={t("site.soonNote")} soon={t("site.soon")} />);

  switch (sec.id) {
    case "themes": {
      const state = await getEditorState(ctx);
      return page(<ThemesSection t={t} locale={i18n.locale} current={state.templateKey} apply={applyTemplateAction.bind(null, slug)} msgs={msgs} previewHref={(key) => `${base}/website/themes/${key}`} />);
    }
    case "colors": {
      const state = await getEditorState(ctx);
      return page(<ColorsSection t={t} draft={state.draft} save={themeAction.bind(null, slug)} msgs={{ ...msgs, success: t("web.draftSaved") }} />);
    }
    case "custom": {
      const state = await getEditorState(ctx);
      return page(<CustomSection t={t} draft={state.draft} editorHref={editorHref} />);
    }
    case "testimonials": case "faqs": {
      const state = await getEditorState(ctx);
      return page(<ItemsSection t={t} draft={state.draft} type={sec.id === "faqs" ? "faq" : "testimonials"} editorHref={editorHref} />);
    }
    case "info": {
      const [state, branches, clinic] = await Promise.all([getEditorState(ctx), listBranches(ctx, { activeOnly: true }), getClinicSettings(ctx)]);
      return page(<InfoSection t={t} clinic={clinic} languages={state.draft.enabledLocales} branches={branches}
        settingsHref={can(ctx, "settings.manage") ? `${base}/settings` : undefined} branchesHref={can(ctx, "branches.manage") ? `${base}/branches` : undefined} />);
    }
    case "services": {
      const services = await listServices(ctx);
      return page(<ServicesSection t={t} services={services} money={(c) => formatMoney(c, ctx.clinic.currency, i18n.intl)} manageHref={can(ctx, "services.manage") ? `${base}/services` : undefined} />);
    }
    case "doctors": {
      const doctors = await listDoctors(ctx);
      return page(<DoctorsSection t={t} doctors={doctors} manageHref={can(ctx, "doctors.manage") ? `${base}/doctors` : undefined} />);
    }
    case "editor": {
      const [state, ent, site] = await Promise.all([getEditorState(ctx), withTenant(ctx, (tx) => getEntitlements(tx, ctx.clinicId)), getSiteCatalogue(ctx)]);
      const canPublish = can(ctx, "website.publish");
      const help = Object.fromEntries(SECTION_TYPES.map((type) => {
        const g = SECTION_GUIDE[type];
        return [type, {
          desc: t(`web.guide.${type}`),
          managed: g.managed ? { text: t(`web.guide.${type}.managed`), href: g.managedAt && g.perm && can(ctx, g.perm) ? `${base}${g.managedAt}` : undefined } : undefined,
        }];
      })) as SectionHelp;
      return page(
        <div className="grid gap-6">
          <WebsiteEditor
            initial={state.draft}
            site={site}
            templateKey={state.templateKey}
            help={help}
            placeholders={Object.fromEntries(PLACEHOLDER_FIELDS.map((k) => [k, t(`web.ph.${k}`)]))}
            text={Object.fromEntries([
              ...(["title", "subtitle", "body", "intro", "ctaLabel", "imageUrl", "mapUrl", "question", "answer", "quote", "author"] as const).map((k) => [`field.${k}`, t(`web.field.${k}`)]),
              ...SECTION_TYPES.map((k) => [`section.${k}`, t(`web.section.${k}`)]),
            ])}
            maxLocales={ent.features.website_locales?.limit ?? 1}
            save={saveDraftAction.bind(null, slug)}
            publishAction={canPublish ? publishAction.bind(null, slug) : undefined}
            labels={{
              saveDraft: t("web.saveDraft"), publish: t("web.publish"), theme: t("web.theme"), font: t("web.font"),
              locales: t("web.locales"), defaultLocale: t("web.defaultLocale"), visible: t("web.visible"), moveUp: t("web.moveUp"),
              moveDown: t("web.moveDown"), addSection: t("web.addSection"), delete: t("common.delete"), draftSaved: t("web.draftSaved"),
              published: t("web.published"), unsaved: t("web.unsaved"), error: t("error.VALIDATION"), planLimit: t("error.PLAN_LIMIT"),
              tabEdit: t("web.tab.edit"), tabPreview: t("web.tab.preview"), previewTitle: t("web.previewTitle"), clickToEdit: t("web.clickToEdit"), open: t("web.guide.open"),
            }}
          />
          <Panel title={t("web.versions")}>
            {state.versions.length === 0 ? <p className="text-muted">{t("web.notPublished")}</p> : (
              <ul className="grid gap-2 text-sm">
                {state.versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-2">
                    <span className="tabular-nums">v{v.versionNumber} · {formatLocal(v.createdAt, ctx.clinic.timezone, i18n.intl)} {v.id === state.publishedVersionId ? "●" : ""}</span>
                    {canPublish && v.id !== state.publishedVersionId && (
                      <ActionForm action={restoreVersionAction.bind(null, slug, v.id)} messages={msgs} className="">
                        <SubmitButton className="btn-link">{t("web.restore")}</SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>,
      );
    }
    default:
      notFound();
  }
}
