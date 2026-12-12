import { notFound } from "next/navigation";
import { NoPermission } from "@/components/ui";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { withTenant } from "@/lib/db/tenant";
import { formatLocal, formatMoney } from "@/lib/time";
import { getBillingOverview } from "@/modules/billing/service";
import { listStaff } from "@/modules/memberships/service";
import { listRoles } from "@/modules/rbac/roles";
import { getEntitlements, type FeatureKey } from "@/modules/billing/entitlements";
import { getClinicSettings } from "@/modules/clinics/service";
import { listDomains, subdomainUrl } from "@/modules/domains/service";
import { can } from "@/modules/rbac/policy";
import { getEditorState } from "@/modules/website/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { checkoutAction, portalAction, settingsPartAction } from "@/app/app/[clinic]/actions";
import { findSettingsSection } from "@/features/clinic-settings/registry";
import {
  BillingSection, GeneralSection, LanguageSection, LocalizationSection, PlanSection, SETTINGS_ICONS, StatusSection, SupportSection, UsersSection,
} from "@/features/clinic-settings/sections";
import { SETTINGS_SOON } from "@/features/clinic-settings/soon";
import { ReadyPill, SoonForm, SoonPill } from "@/features/clinic-website/ui";
import { siteStatus, WHATSAPP_NUMBER, whatsappHref } from "../../home";

const FEATURES: FeatureKey[] = ["branches", "doctors", "staff", "website_locales", "custom_domain", "email_reminders"];

type Props = { params: Promise<{ clinic: string; section: string }> };

/** One settings section: a working page on the real backend, or a disabled preview ("قيد التجهيز"). */
export default async function SettingsSectionPage({ params }: Props) {
  const p = await params;
  const sec = findSettingsSection(p.section);
  if (!sec) notFound();
  const { slug, ctx, t: tt, i18n, msgs, base } = await pageContext(Promise.resolve(p));
  const t = (key: string, vars?: Record<string, string | number>) => tt(key as DictKey, vars);
  if (sec.perm && !can(ctx, sec.perm)) return <NoPermission text={t("state.noPermission")} />;
  const Icon = SETTINGS_ICONS[sec.id];

  const page = (body: React.ReactNode) => (
    <div className="@container text-ink" data-testid={`cs-${sec.id}`}>
      <Breadcrumbs label={t("nav.settings")} parent={{ href: `${base}/settings`, text: t("nav.settings") }} current={t(`cs.sec.${sec.id}`)} />
      <header className="mt-2 mb-6 flex items-start gap-4">
        <span className={sec.ready ? "grid size-12 shrink-0 place-items-center rounded-2xl bg-sky text-primary" : "grid size-12 shrink-0 place-items-center rounded-2xl bg-ground text-muted"}><Icon aria-hidden className="size-6" /></span>
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-3 text-3xl font-semibold">{t(`cs.sec.${sec.id}`)}{sec.ready ? <ReadyPill text={t("site.ready")} /> : <SoonPill text={t("site.soon")} />}</h1>
          <p className="mt-1 text-muted">{t(`cs.sec.${sec.id}.desc`)}</p>
        </div>
      </header>
      {body}
    </div>
  );

  const spec = SETTINGS_SOON[sec.id];
  if (!sec.ready && spec) return page(<SoonForm spec={spec} label={(k) => t(`cs.${k}`)} note={t("site.soonNote")} soon={t("site.soon")} />);

  switch (sec.id) {
    case "general":
      return page(<GeneralSection t={t} c={await getClinicSettings(ctx)} save={settingsPartAction.bind(null, slug, "general")} msgs={msgs} />);
    case "localization":
      return page(<LocalizationSection t={t} c={await getClinicSettings(ctx)} save={settingsPartAction.bind(null, slug, "localization")} msgs={msgs} />);
    case "status": {
      const [state, ent, domains] = await Promise.all([
        getEditorState(ctx), withTenant(ctx, (tx) => getEntitlements(tx, ctx.clinicId)),
        can(ctx, "website.publish") ? listDomains(ctx) : Promise.resolve([]),
      ]);
      return page(
        <StatusSection
          t={t} status={siteStatus(ent, !!state.publishedVersionId)}
          publishedAt={state.publishedAt ? formatLocal(state.publishedAt, ctx.clinic.timezone, i18n.intl) : null}
          versions={state.versions.length}
          domains={{ total: domains.length, verified: domains.filter((d) => d.status === "verified").length }}
          liveUrl={state.publishedAt ? subdomainUrl(ctx.clinic.slug) : null}
          websiteHref={`${base}/website`} previewHref={`/site/${ctx.clinic.slug}?preview=1`}
        />,
      );
    }
    case "language": {
      const siteLocales = can(ctx, "website.edit") ? (await getEditorState(ctx)).draft.enabledLocales : null;
      return page(
        <LanguageSection
          t={t} current={i18n.locale} next={`${base}/settings/language`} clinicLocale={ctx.clinic.defaultLocale} siteLocales={siteLocales}
          localizationHref={can(ctx, "settings.manage") ? `${base}/settings/localization` : undefined}
          editorHref={can(ctx, "website.edit") ? `${base}/website/editor` : undefined}
        />,
      );
    }
    case "plan": {
      const o = await getBillingOverview(ctx);
      const ent = o.entitlements;
      const day = (d: Date) => formatLocal(d, ctx.clinic.timezone, i18n.intl, { timeStyle: undefined });
      return page(
        <PlanSection t={t} msgs={msgs} v={{
          current: { name: ent.planName, key: ent.planKey, status: ent.status, usable: ent.usable, trialUntil: ent.status === "trialing" && ent.trialEndsAt ? day(ent.trialEndsAt) : null },
          limits: FEATURES.map((f) => { const x = ent.features[f]; return { key: f, value: !x?.enabled ? t("common.no") : x.limit === null || x.limit === undefined ? "∞" : String(x.limit) }; }),
          plans: o.plans.map((pl) => ({
            key: pl.key, name: pl.name, price: formatMoney(pl.priceCents, pl.currency, i18n.intl), current: pl.key === ent.planKey,
            choose: o.configured && pl.key !== ent.planKey ? checkoutAction.bind(null, slug, pl.key) : undefined,
          })),
          configured: o.configured,
        }} />,
      );
    }
    case "billing": {
      const o = await getBillingOverview(ctx);
      return page(
        <BillingSection t={t} msgs={msgs}
          portal={o.configured && o.subscription?.stripeCustomerId ? portalAction.bind(null, slug) : undefined}
          invoices={o.invoices.map((i) => ({
            id: i.id, date: formatLocal(i.createdAt, ctx.clinic.timezone, i18n.intl, { timeStyle: undefined }), amount: formatMoney(i.amountCents, i.currency, i18n.intl),
            status: i.status, url: i.hostedInvoiceUrl?.startsWith("https://") ? i.hostedInvoiceUrl : null,
          }))} />,
      );
    }
    case "users": {
      const [{ members, invitations }, roles, ent] = await Promise.all([listStaff(ctx), listRoles(ctx), withTenant(ctx, (tx) => getEntitlements(tx, ctx.clinicId))]);
      const roleName = (key: string) => { const r = roles.find((x) => x.key === key); return r && !r.isSystem ? r.name : t(`role.${key}`); };
      const now = Date.now();
      const lim = ent.features.staff;
      return page(
        <UsersSection t={t} manageHref={`${base}/staff`}
          limit={!lim?.enabled ? "0" : lim.limit === null || lim.limit === undefined ? "∞" : String(lim.limit)}
          members={members.map((m) => ({ id: m.id, name: m.fullName, email: m.email, role: roleName(m.roleKey), active: m.status === "active", you: m.userId === ctx.userId }))}
          invites={invitations.filter((i) => !i.acceptedAt && !i.revokedAt && i.expiresAt.getTime() > now)
            .map((i) => ({ id: i.id, email: i.email, role: roleName(i.roleKey), expires: formatLocal(i.expiresAt, ctx.clinic.timezone, i18n.intl, { timeStyle: undefined }) }))} />,
      );
    }
    case "support":
      return page(<SupportSection t={t} whatsapp={whatsappHref(WHATSAPP_NUMBER)} />);
    default:
      notFound();
  }
}
