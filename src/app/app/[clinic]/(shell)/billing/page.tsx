import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, NoPermission, PageHeader } from "@/components/ui";
import { can } from "@/modules/rbac/policy";
import { getBillingOverview } from "@/modules/billing/service";
import { formatLocal, formatMoney } from "@/lib/time";
import type { DictKey } from "@/lib/i18n/dictionaries";
import type { FeatureKey } from "@/modules/billing/entitlements";
import { pageContext } from "@/app/app/[clinic]/_page";
import { checkoutAction, portalAction } from "@/app/app/[clinic]/actions";

const FEATURES: FeatureKey[] = ["branches", "doctors", "staff", "website_locales", "custom_domain", "email_reminders"];

export default async function BillingPage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<{ checkout?: string }> }) {
  const { slug, ctx, t, i18n, msgs } = await pageContext(params);
  if (!can(ctx, "billing.manage")) return <NoPermission text={t("state.noPermission")} />;
  const sp = await searchParams;
  const o = await getBillingOverview(ctx);
  const ent = o.entitlements;
  return (
    <>
      <PageHeader title={t("nav.billing")} />
      {sp.checkout === "success" && <p className="alert-success mb-4">{t("common.saved")}</p>}
      {!o.configured && <p className="mb-4 rounded bg-amber-50 p-3 text-sm text-amber-900">{t("billing.notConfigured")}</p>}
      <Card title={t("billing.plan")} className="mb-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xl font-semibold">{ent.planName}</span>
          <Badge tone={ent.usable ? "green" : "red"}>{ent.status}</Badge>
          {ent.status === "trialing" && ent.trialEndsAt && <span className="text-sm text-slate-600">{t("billing.trialUntil", { date: formatLocal(ent.trialEndsAt, ctx.clinic.timezone, i18n.intl, { timeStyle: undefined }) })}</span>}
          {o.configured && o.subscription?.stripeCustomerId && (
            <ActionForm action={portalAction.bind(null, slug)} messages={msgs} className="ms-auto"><SubmitButton className="btn-secondary">{t("billing.portal")}</SubmitButton></ActionForm>
          )}
        </div>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {o.plans.map((p) => (
          <Card key={p.id} title={p.name}>
            <p className="mb-3 text-2xl font-semibold">{formatMoney(p.priceCents, p.currency, i18n.intl)} <span className="text-sm font-normal text-slate-500">{t("billing.perMonth")}</span></p>
            {p.key === ent.planKey ? <Badge tone="blue">{t("billing.plan")}</Badge> : o.configured ? (
              <ActionForm action={checkoutAction.bind(null, slug, p.key)} messages={msgs}><SubmitButton>{t("billing.choose")}</SubmitButton></ActionForm>
            ) : null}
          </Card>
        ))}
      </div>
      <Card title={t("billing.limits")} className="mt-4">
        <table className="table"><tbody>
          {FEATURES.map((f) => {
            const v = ent.features[f];
            return <tr key={f}><td>{t(`feature.${f}` as DictKey)}</td><td>{!v?.enabled ? t("common.no") : v.limit ?? "∞"}</td></tr>;
          })}
        </tbody></table>
      </Card>
      <Card title={t("billing.invoices")} className="mt-4">
        {o.invoices.length === 0 ? <p className="text-sm text-slate-600">{t("state.empty")}</p> : (
          <table className="table"><tbody>
            {o.invoices.map((inv) => (
              <tr key={inv.id}>
                <td>{formatLocal(inv.createdAt, ctx.clinic.timezone, i18n.intl)}</td>
                <td>{formatMoney(inv.amountCents, inv.currency, i18n.intl)}</td>
                <td><Badge>{inv.status}</Badge></td>
                <td>{inv.hostedInvoiceUrl?.startsWith("https://") && <a className="btn-link" href={inv.hostedInvoiceUrl} target="_blank" rel="noreferrer">PDF</a>}</td>
              </tr>
            ))}
          </tbody></table>
        )}
      </Card>
    </>
  );
}
