import { ActionForm, SubmitButton } from "@/components/action-form";
import { Card, Field, NoPermission, PageHeader } from "@/components/ui";
import { WebsiteEditor } from "@/components/website-editor";
import { can } from "@/modules/rbac/policy";
import { getEditorState } from "@/modules/website/service";
import { TEMPLATES } from "@/modules/website/templates";
import { SECTION_TYPES } from "@/modules/website/sections";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { getEntitlements } from "@/modules/billing/entitlements";
import { withTenant } from "@/lib/db/tenant";
import { formatLocal } from "@/lib/time";
import { subdomainUrl } from "@/modules/domains/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { siteStatus } from "../home";
import { LockCard } from "./lock-card";
import { applyTemplateAction, publishAction, restoreVersionAction, saveDraftAction } from "@/app/app/[clinic]/actions";

export default async function WebsitePage({ params }: { params: Promise<{ clinic: string }> }) {
  const { slug, ctx, t, i18n, msgs } = await pageContext(params);
  if (!can(ctx, "website.edit")) return <NoPermission text={t("state.noPermission")} />;
  const [state, ent] = await Promise.all([getEditorState(ctx), withTenant(ctx, (tx) => getEntitlements(tx, ctx.clinicId))]);
  const canPublish = can(ctx, "website.publish");
  const live = subdomainUrl(ctx.clinic.slug);
  const siteOpen = siteStatus(ent, !!state.publishedVersionId) === "open";
  return (
    <>
      <PageHeader
        title={t("web.editor")}
        subtitle={state.publishedAt ? `${t("web.versions")}: ${formatLocal(state.publishedAt, ctx.clinic.timezone, i18n.intl)}` : t("web.notPublished")}
        actions={<>
          <a className="btn-secondary" href={`/site/${ctx.clinic.slug}?preview=1`} target="_blank" rel="noreferrer">{t("web.preview")}</a>
          {state.publishedAt && <a className="btn-secondary" href={live} target="_blank" rel="noreferrer">{t("web.viewLive")}</a>}
        </>}
      />
      <LockCard
        open={siteOpen}
        previewHref={`/app/${slug}/website/locked-preview`}
        texts={{
          title: t("lock.title"), lead: t("lock.lead"),
          status: t(siteOpen ? "home.open" : "home.locked"),
          password: t("lock.password"), show: t("lock.show"), save: t("lock.save"),
          toggle: t(siteOpen ? "lock.lock" : "lock.activate"),
          preparing: t("lock.preparing"), preview: t("lock.preview"),
        }}
      />
      <div className="grid gap-4 xl:grid-cols-4">
        <div className="xl:col-span-3">
          <WebsiteEditor
            initial={state.draft}
            text={Object.fromEntries([
              ...(["title", "subtitle", "body", "intro", "ctaLabel", "imageUrl", "mapUrl", "question", "answer", "quote", "author"] as const).map((k) => [`field.${k}`, t(`web.field.${k}`)]),
              ...SECTION_TYPES.map((k) => [`section.${k}`, t(`web.section.${k}` as DictKey)]),
            ])}
            maxLocales={ent.features.website_locales?.limit ?? 1}
            save={saveDraftAction.bind(null, slug)}
            publishAction={canPublish ? publishAction.bind(null, slug) : undefined}
            labels={{
              saveDraft: t("web.saveDraft"), publish: t("web.publish"), theme: t("web.theme"), font: t("web.font"),
              locales: t("web.locales"), defaultLocale: t("web.defaultLocale"), visible: t("web.visible"), moveUp: t("web.moveUp"),
              moveDown: t("web.moveDown"), addSection: t("web.addSection"), delete: t("common.delete"), draftSaved: t("web.draftSaved"),
              published: t("web.published"), unsaved: t("web.unsaved"), error: t("error.VALIDATION"), planLimit: t("error.PLAN_LIMIT"),
            }}
          />
        </div>
        <div className="space-y-4">
          <Card title={t("web.template")}>
            <ActionForm action={applyTemplateAction.bind(null, slug)} messages={msgs} confirm={t("web.applyTemplate")}>
              <Field label={t("web.template")} name="templateKey">
                <select name="templateKey" defaultValue={state.templateKey} className="input">
                  {TEMPLATES.map((tpl) => <option key={tpl.key} value={tpl.key}>{tpl.name[i18n.locale]}</option>)}
                </select>
              </Field>
              <SubmitButton className="btn-secondary">{t("web.applyTemplate")}</SubmitButton>
            </ActionForm>
          </Card>
          <Card title={t("web.versions")}>
            {state.versions.length === 0 ? <p className="text-sm text-slate-600">{t("web.notPublished")}</p> : (
              <ul className="space-y-2 text-sm">
                {state.versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between">
                    <span>v{v.versionNumber} · {formatLocal(v.createdAt, ctx.clinic.timezone, i18n.intl)} {v.id === state.publishedVersionId ? "●" : ""}</span>
                    {canPublish && v.id !== state.publishedVersionId && (
                      <ActionForm action={restoreVersionAction.bind(null, slug, v.id)} messages={msgs} className="">
                        <SubmitButton className="btn-link">{t("web.restore")}</SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
