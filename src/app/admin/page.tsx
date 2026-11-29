import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/modules/auth/session";
import { adminAuditLog, adminOverview } from "@/modules/admin/service";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { formatLocal } from "@/lib/time";
import { adminPlanAction, adminStatusAction } from "./actions";

export const dynamic = "force-dynamic";

/** Platform-owner console. Non-admins get a 404 (the console's existence is not revealed). */
export default async function AdminPage() {
  const user = await requireUser();
  if (!user.isPlatformAdmin) notFound();
  const i18n = await getI18n();
  const { t } = i18n;
  if (!user.mfaEnabledAt) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <p role="alert" className="mb-4 rounded bg-amber-50 p-4 text-amber-900" data-testid="admin-mfa-required">{t("mfa.adminRequired")}</p>
        <Link className="btn-primary" href="/account">{t("mfa.account")}</Link>
      </main>
    );
  }
  const msgs = formMessages(i18n, "common.saved");
  const [o, audit] = await Promise.all([adminOverview(), adminAuditLog(100)]);
  return (
    <main className="mx-auto max-w-7xl p-6">
      <PageHeader title={t("nav.admin")} actions={<Link className="btn-secondary" href="/app">{t("common.back")}</Link>} />
      <Card title={t("admin.stats")} className="mb-4">
        <div className="grid gap-4 text-sm sm:grid-cols-5">
          <div><div className="text-2xl font-semibold">{o.clinics.length}</div>{t("admin.clinics")}</div>
          <div><div className="text-2xl font-semibold">{Number(o.stats?.users ?? 0)}</div>{t("admin.users")}</div>
          <div><div className="text-2xl font-semibold">{Number(o.stats?.pendingJobs ?? 0)}</div>{t("admin.pendingMail")}</div>
          <div><div className="text-2xl font-semibold text-red-700">{Number(o.stats?.failedJobs ?? 0)}</div>{t("admin.failedMail")}</div>
          <div><div className="text-2xl font-semibold">{Number(o.stats?.unprocessedWebhooks ?? 0)}</div>{t("admin.webhooks")}</div>
        </div>
      </Card>
      <Card title={t("admin.clinics")} className="mb-4">
        <table className="table">
          <thead><tr><th>{t("common.name")}</th><th>{t("billing.plan")}</th><th>{t("common.status")}</th><th>30d</th><th>{t("nav.staff")}</th><th>{t("common.actions")}</th></tr></thead>
          <tbody>
            {o.clinics.map((c) => (
              <tr key={c.id}>
                <td>{c.name}<div className="text-xs text-slate-500">{c.slug} · {formatLocal(c.createdAt, "UTC", i18n.intl)}</div></td>
                <td>
                  <ActionForm action={adminPlanAction.bind(null, c.id)} messages={msgs} className="flex gap-1">
                    <select name="plan" defaultValue={c.planKey ?? "starter"} className="input">
                      <option value="starter">Starter</option><option value="professional">Professional</option><option value="multi_location">Multi-location</option>
                    </select>
                    <select name="status" defaultValue={c.subStatus ?? "active"} className="input">
                      {["trialing", "active", "past_due", "canceled"].map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <SubmitButton className="btn-secondary">{t("admin.setPlan")}</SubmitButton>
                  </ActionForm>
                </td>
                <td><Badge tone={c.status === "active" ? "green" : "red"}>{c.status}</Badge></td>
                <td>{c.appointments30d}</td>
                <td>{c.members}</td>
                <td>
                  <ActionForm action={adminStatusAction.bind(null, c.id, c.status === "active" ? "suspended" : "active")} messages={msgs} className="">
                    <SubmitButton className={c.status === "active" ? "btn-danger" : "btn-secondary"}>{t(c.status === "active" ? "admin.suspend" : "admin.reactivate")}</SubmitButton>
                  </ActionForm>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t("admin.templates")}>
          <ul className="space-y-1 text-sm">{o.templates.map((tpl) => <li key={tpl.key}>{tpl.name[i18n.locale]} · {tpl.sections} {t("admin.sections")}</li>)}</ul>
        </Card>
        <Card title={t("nav.audit")} className="lg:col-span-2">
          <table className="table"><tbody>
            {audit.map((a) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap">{formatLocal(a.createdAt, "UTC", i18n.intl)}</td>
                <td>{a.actorName ?? t("audit.system")}</td><td><code>{a.action}</code></td>
                <td className="text-xs text-slate-500">{o.clinics.find((c) => c.id === a.clinicId)?.slug ?? "platform"}</td>
              </tr>
            ))}
          </tbody></table>
        </Card>
      </div>
    </main>
  );
}
