import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Badge, Card, PageHeader } from "@/components/ui";
import { requireUser } from "@/modules/auth/session";
import { adminAuditLog, adminOverview } from "@/modules/admin/service";
import { getI18n } from "@/lib/i18n/server";
import { formMessages } from "@/lib/i18n/messages";
import { formatLocal } from "@/lib/time";
import { listPartnerApplications } from "@/modules/partners/service";
import { listContactMessages } from "@/modules/contact/service";
import { listSubscribers } from "@/modules/newsletter/service";
import { CONTACT_STATUSES, CONTACT_TOPICS, PARTNER_STATUSES } from "@/lib/db/schema";
import { adminContactStatusAction, adminPartnerStatusAction, adminPlanAction, adminStatusAction } from "./actions";

export const dynamic = "force-dynamic";

/** Platform-owner console. Non-admins get a 404 (the console's existence is not revealed). */
export default async function AdminPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic: topicParam } = await searchParams;
  const topic = (CONTACT_TOPICS as readonly string[]).includes(topicParam ?? "") ? (topicParam as (typeof CONTACT_TOPICS)[number]) : undefined;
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
  const [o, audit, partners, contacts, subscribers] = await Promise.all([adminOverview(), adminAuditLog(100), listPartnerApplications(100), listContactMessages(100, topic), listSubscribers()]);
  const confirmed = subscribers.filter((s) => s.status === "confirmed");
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
      <Card title={`${t("admin.contacts")} (${contacts.filter((c) => c.status === "new").length} ${t("admin.contactStatus.new")})`} className="mb-4">
        {/* Filter by topic: /support, /services/integration and /services/consultations land here too. */}
        <nav className="mb-3 flex flex-wrap gap-1 text-sm" aria-label={t("admin.contactTopic")} data-testid="admin-contact-topics">
          <Link href="/admin" aria-current={!topic ? "page" : undefined} className={!topic ? "btn-primary" : "btn-secondary"}>{t("admin.contactAll")}</Link>
          {CONTACT_TOPICS.map((k) => <Link key={k} href={`/admin?topic=${k}`} aria-current={topic === k ? "page" : undefined} className={topic === k ? "btn-primary" : "btn-secondary"}>{t(`admin.contactTopics.${k}`)}</Link>)}
        </nav>
        {contacts.length === 0 ? (
          <p className="text-sm text-slate-500" data-testid="admin-contacts-empty">{t("admin.contactsEmpty")}</p>
        ) : (
          <table className="table" data-testid="admin-contacts">
            <thead><tr><th>{t("common.name")}</th><th>{t("admin.contactTopic")}</th><th>{t("admin.partnerMessage")}</th><th>{t("common.status")}</th></tr></thead>
            <tbody>
              {contacts.map((c) => (
                <tr key={c.id}>
                  <td>
                    {c.fullName}{c.clinic ? <> · {c.clinic}</> : null}
                    <div className="text-xs text-slate-500"><a className="underline" href={`mailto:${c.email}`}>{c.email}</a> · {c.locale}{c.userId ? " · account" : ""} · {formatLocal(c.createdAt, "UTC", i18n.intl)}</div>
                  </td>
                  <td className="text-sm">
                    {t(`admin.contactTopics.${c.topic}`)}
                    {c.software && <div className="text-xs text-slate-500">{t("admin.contactSoftware")}: {c.software}</div>}
                    {c.teamSize && <div className="text-xs text-slate-500">{t("admin.contactTeam")}: {c.teamSize}</div>}
                    {c.callTime && <div className="text-xs text-slate-500">{t("admin.contactCall")}: {t(`admin.callTimes.${c.callTime}`)}</div>}
                  </td>
                  <td className="max-w-md text-sm whitespace-pre-line">{c.message}</td>
                  <td>
                    <ActionForm action={adminContactStatusAction.bind(null, c.id)} messages={msgs} className="flex gap-1">
                      <select name="status" defaultValue={c.status} className="input">
                        {CONTACT_STATUSES.map((s) => <option key={s} value={s}>{t(`admin.contactStatus.${s}`)}</option>)}
                      </select>
                      <SubmitButton className="btn-secondary">{t("common.save")}</SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card title={`${t("admin.newsletter")} (${confirmed.length} ${t("admin.newsletterConfirmed")}, ${subscribers.length - confirmed.length} ${t("admin.newsletterPending")})`} className="mb-4">
        {/* Sending is manual for now: each confirmed address comes with its own unsubscribe link to put in the email. */}
        <p className="mb-3 text-sm text-slate-500">{t("admin.newsletterHelp")}</p>
        {confirmed.length === 0 ? (
          <p className="text-sm text-slate-500" data-testid="admin-newsletter-empty">{t("admin.newsletterEmpty")}</p>
        ) : (
          <table className="table" data-testid="admin-newsletter">
            <thead><tr><th>{t("common.email")}</th><th>{t("admin.newsletterSince")}</th><th>{t("admin.newsletterUnsubscribe")}</th></tr></thead>
            <tbody>
              {confirmed.map((s) => (
                <tr key={s.id}>
                  <td><span dir="ltr">{s.email}</span> <span className="text-xs text-slate-500">· {s.locale}</span></td>
                  <td className="text-sm">{s.confirmedAt ? formatLocal(s.confirmedAt, "UTC", i18n.intl) : ""}</td>
                  <td className="max-w-xs truncate text-xs" dir="ltr"><code>{s.unsubscribeUrl}</code></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <Card title={`${t("admin.partners")} (${partners.filter((p) => p.status === "new").length} ${t("admin.partnerStatus.new")})`} className="mb-4">
        {partners.length === 0 ? (
          <p className="text-sm text-slate-500" data-testid="admin-partners-empty">{t("admin.partnersEmpty")}</p>
        ) : (
          <table className="table" data-testid="admin-partners">
            <thead><tr><th>{t("common.name")}</th><th>{t("admin.partnerKind")}</th><th>{t("admin.partnerMessage")}</th><th>{t("common.status")}</th></tr></thead>
            <tbody>
              {partners.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.fullName} · {p.company}
                    <div className="text-xs text-slate-500"><a className="underline" href={`mailto:${p.email}`}>{p.email}</a>{p.website ? <> · {p.website}</> : null} · {p.locale} · {formatLocal(p.createdAt, "UTC", i18n.intl)}</div>
                  </td>
                  <td className="text-sm">{p.kind} · {p.clinics.replace("_", "–")}</td>
                  <td className="max-w-md text-sm whitespace-pre-line">{p.message}</td>
                  <td>
                    <ActionForm action={adminPartnerStatusAction.bind(null, p.id)} messages={msgs} className="flex gap-1">
                      <select name="status" defaultValue={p.status} className="input">
                        {PARTNER_STATUSES.map((s) => <option key={s} value={s}>{t(`admin.partnerStatus.${s}`)}</option>)}
                      </select>
                      <SubmitButton className="btn-secondary">{t("common.save")}</SubmitButton>
                    </ActionForm>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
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
