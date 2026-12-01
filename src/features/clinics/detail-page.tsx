import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Facts as FactList } from "@/components/ui/facts";
import { Empty, Panel } from "@/components/ui/panel";
import { Status } from "@/components/ui/status";
import { entitlement } from "@/features/platform/commands";
import { createFormat, type Format } from "@/features/overview/format";
import { cn, must } from "@/lib/utils";
import { ActionList } from "./action-dialog";
import { AccountBadge, SiteBadge, SubscriptionBadge } from "./badges";
import { actionKinds, type Actor, type State } from "./contract";
import { rowsOf, type ClinicRow } from "./query";
import { blockedBy } from "./rules";
import { TabNav } from "./tab-nav";
import type { Tab } from "./tabs";

function Facts({ items }: { items: [string, ReactNode][] }) {
  return <FactList items={items} empty={useTranslations("clinics.detail")("none")} />;
}

type Ctx = { state: State; c: ClinicRow; f: Format };

export function ClinicDetailPage({ state, id, tab, actor, created }: { state: State; id: string; tab: Tab; actor: Actor; created: boolean }) {
  const t = useTranslations("clinics");
  const nav = useTranslations("nav");
  const f = createFormat(useLocale(), state.overview.source.timeZone);
  const c = rowsOf(state).find((r) => r.id === id)!;
  const ctx = { state, c, f };
  const view: Record<Tab, () => ReactNode> = {
    overview: () => <OverviewTab {...ctx} />,
    data: () => <DataTab {...ctx} />,
    users: () => <UsersTab {...ctx} />,
    billing: () => <BillingTab {...ctx} />,
    site: () => <SiteTab {...ctx} />,
    usage: () => <UsageTab {...ctx} />,
    log: () => <Panel id="log" title={t("tab.log")}><LogList {...ctx} /></Panel>,
    support: () => <SupportTab {...ctx} />,
    state: () => <StateTab {...ctx} actor={actor} />,
  };
  return (
    <div className="@container">
      <Breadcrumbs label={t("detail.crumbs")} parent={{ href: "/owner/clinics", text: nav("clinics.label") }} current={c.name} />
      <header className="mt-1 mb-5">
        <h1 className="text-3xl font-semibold break-words"><bdi>{c.name}</bdi></h1>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {([
            [t("data.code"), <bdi key="c">{c.profile.code}</bdi>],
            [t("detail.accountNow"), <AccountBadge key="a" value={c.profile.account} />],
            [t("detail.subscriptionNow"), <SubscriptionBadge key="s" value={c.subscription?.status} />],
            [t("detail.siteNow"), <SiteBadge key="w" value={c.profile.site} />],
          ] as const).map(([label, value]) => <div key={label} className="flex items-center gap-2"><dt className="text-muted">{label}</dt><dd>{value}</dd></div>)}
        </dl>
      </header>
      {created && <p role="status" className="mb-4 rounded-xl bg-good px-4 py-3 text-good-ink">{t("new.created")}</p>}
      <TabNav id={id} current={tab} />
      <div className="mt-4 grid gap-4">{view[tab]()}</div>
      <p className="mt-5 max-w-[70ch] text-sm text-muted">{t("detail.privacy")}</p>
    </div>
  );
}

function OverviewTab({ state, c, f }: Ctx) {
  const t = useTranslations("clinics");
  const p = c.profile;
  const due = state.overview.invoices.filter((i) => i.clinicId === c.id).length;
  const tickets = state.tickets.filter((k) => k.clinicId === c.id && k.status === "open").length;
  const full = Math.round((p.usage.storageMb / ((state.plans.find((x) => x.id === c.subscription?.planId)?.storageMb ?? p.usage.storageLimitMb) || 1)) * 100);
  const issues = [
    p.account === "suspended" && [t("overview.suspended"), "state"],
    due > 0 && [t("overview.lateInvoices", { v: f.number(due) }), "billing"],
    tickets > 0 && [t("overview.openTickets", { v: f.number(tickets) }), "support"],
    p.domain?.status === "failed" && [t("overview.domainFailed"), "site"],
    p.domain?.status === "pending" && [t("overview.domainPending"), "site"],
    full >= 85 && [t("overview.storageHigh", { v: f.number(full) }), "usage"],
  ].filter((x): x is [string, string] => Boolean(x));
  return (
    <>
      <Panel id="attention" title={t("overview.attention")}>
        {issues.length === 0 ? <Empty>{t("overview.calm")}</Empty> : (
          <ul className="grid gap-2 @2xl:grid-cols-2">
            {issues.map(([text, tab]) => (
              <li key={text}><Link href={`/owner/clinics/${c.id}/${tab}`} className="flex min-h-12 items-center gap-3 rounded-xl bg-warn px-4 py-2.5 font-medium text-warn-ink transition-opacity hover:opacity-85"><TriangleAlert aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />{text}</Link></li>
            ))}
          </ul>
        )}
      </Panel>
      <div className="grid gap-4 @min-[52rem]:grid-cols-2">
        <Panel id="facts" title={t("overview.facts")}>
          <Facts items={[
            [t("data.specialty"), t(`specialty.${p.specialty}`)],
            [t("data.city"), <bdi key="c">{c.city}</bdi>],
            [t("billing.plan"), <bdi key="p">{state.overview.plans.find((x) => x.id === c.subscription?.planId)?.name}</bdi>],
            [t("data.created"), f.fullDay(c.createdAt)],
            [t("data.activity"), f.stamp(p.lastActivity)],
          ]} />
        </Panel>
        <Panel id="recent" title={t("overview.recent")}><LogList state={state} c={c} f={f} limit={4} /></Panel>
      </div>
    </>
  );
}

function DataTab({ c, f }: Ctx) {
  const t = useTranslations("clinics");
  const p = c.profile;
  return (
    <Panel id="data" title={t("tab.data")}>
      <Facts items={[
        [t("data.name"), <bdi key="n">{c.name}</bdi>],
        [t("data.code"), <bdi key="c">{p.code}</bdi>],
        [t("data.specialty"), t(`specialty.${p.specialty}`)],
        [t("data.email"), p.email && <bdi>{p.email}</bdi>],
        [t("data.city"), c.city && <bdi>{c.city}</bdi>],
        [t("data.language"), t(`locale.${p.locale}`)],
        [t("data.timeZone"), <bdi key="z">{p.timeZone}</bdi>],
        [t("data.created"), f.stamp(c.createdAt)],
        [t("data.activity"), f.stamp(p.lastActivity)],
      ]} />
    </Panel>
  );
}

function UsersTab({ c, f }: Ctx) {
  const t = useTranslations("clinics.users");
  const title = useTranslations("clinics.tab")("users");
  return (
    <Panel id="users" title={title}>
      {c.profile.staff.length === 0 ? <Empty>{t("empty")}</Empty> : (
        <ul>
          {c.profile.staff.map((u) => (
            <li key={u.id} className="grid gap-x-6 gap-y-1 border-t border-line/50 py-3.5 first:border-0 first:pt-0 last:pb-0 @2xl:grid-cols-[minmax(0,1fr)_9rem_6rem_13rem] @2xl:items-center">
              <span className="min-w-0"><Link href={`/owner/users/${u.personId}`} className="inline-block py-0.5 font-medium underline-offset-4 hover:underline"><bdi>{u.name}</bdi></Link><span className="block text-sm break-all text-muted"><bdi>{u.email}</bdi></span></span>
              <span><span className="sr-only">{t("role")}: </span>{t(u.role)}</span>
              <span><span className="sr-only">{t("status")}: </span><Status tone={u.status === "active" ? "good" : "off"}>{t(u.status)}</Status></span>
              <span className="text-sm text-muted">{u.lastSeen ? <>{t("seen")}: {f.stamp(u.lastSeen)}</> : t("never")}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function BillingTab({ state, c, f }: Ctx) {
  const t = useTranslations("clinics");
  const inv = useTranslations("overview.invoices");
  const s = c.subscription;
  const due = state.overview.invoices.filter((i) => i.clinicId === c.id);
  const paid = state.paidInvoices.filter((i) => i.clinicId === c.id).sort((a, b) => b.paidAt.localeCompare(a.paidAt));
  const shown = paid.slice(0, 12);
  return (
    <>
      <Panel id="sub" title={t("billing.subscription")}>
        {!s ? <Empty>{t("billing.noSub")}</Empty> : (
          <Facts items={[
            [t("users.status"), <SubscriptionBadge key="s" value={s.status} />],
            [t("billing.plan"), <bdi key="p">{state.overview.plans.find((p) => p.id === s.planId)?.name}</bdi>],
            [t("billing.price"), <span key="m"><bdi>{f.money(s.amountCents, s.currency)}</bdi> {t(`interval.${s.interval}`)}</span>],
            [t("billing.since"), s.paidFrom ? f.fullDay(s.paidFrom) : t("billing.notPaid")],
            ...(s.endedAt ? [[t("billing.ended"), f.fullDay(s.endedAt)] as [string, ReactNode]] : []),
          ]} />
        )}
      </Panel>
      <Panel id="due" title={t("billing.due")}>
        {due.length === 0 ? <Empty>{t("billing.noDue")}</Empty> : (
          <ul>
            {due.map((i) => (
              <li key={i.id} className="border-t border-line/50 first:border-0">
                <Link href={`/owner/invoices/${i.id}`} className="-mx-3 flex min-h-12 flex-wrap items-center gap-x-5 gap-y-1 rounded-xl px-3 py-2.5 hover:bg-sky/50 active:bg-sky">
                  <bdi className="font-medium">{i.number}</bdi><Status tone="bad">{inv(i.issue)}</Status>
                  <span className="text-sm text-muted">{inv("due", { at: f.fullDay(i.dueAt) })}</span>
                  <bdi className="ms-auto font-semibold tabular-nums">{f.money(i.amountCents, i.currency)}</bdi>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Panel id="paid" title={t("billing.paid")}>
        {paid.length === 0 ? <Empty>{t("billing.noPaid")}</Empty> : (
          <>
            <table className="w-full">
              <thead className="text-sm text-muted"><tr>{(["number", "date", "amount"] as const).map((k) => <th key={k} scope="col" className={cn("pb-2 font-normal", k === "amount" ? "text-end" : "text-start")}>{t(`billing.${k}`)}</th>)}</tr></thead>
              <tbody>
                {shown.map((i) => (
                  <tr key={i.id} className="border-t border-line/50">
                    <th scope="row" className="py-2.5 text-start font-normal"><bdi>{i.number}</bdi></th>
                    <td className="text-muted">{f.fullDay(i.paidAt)}</td>
                    <td className="text-end tabular-nums"><bdi>{f.money(i.amountCents, i.currency)}</bdi></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {paid.length > shown.length && <p className="mt-3 text-sm text-muted">{t("billing.more", { shown: f.number(shown.length), total: f.number(paid.length) })}</p>}
          </>
        )}
      </Panel>
    </>
  );
}

function SiteTab({ state, c }: Ctx) {
  const t = useTranslations("clinics");
  const { domain, site } = c.profile;
  const allowed = entitlement(state, c.id, "domains") > 0;
  return (
    <Panel id="site" title={t("tab.site")}>
      <Facts items={[
        [t("site_tab.status"), <SiteBadge key="s" value={site} />],
        [t("site_tab.domain"), domain ? (
          <span key="d">
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><bdi className="break-all">{domain.host}</bdi><Status tone={domain.status === "verified" ? "good" : domain.status === "failed" ? "bad" : "pending"}>{t(`site_tab.${domain.status}`)}</Status></span>
            {domain.status !== "verified" && <span className="mt-1 block max-w-[50ch] text-sm text-muted">{t(`site_tab.${domain.status}Hint`)}</span>}
          </span>
        ) : t(allowed ? "site_tab.noDomain" : "site_tab.notInPlan")],
      ]} />
    </Panel>
  );
}

function UsageTab({ state, c, f }: Ctx) {
  const t = useTranslations("clinics.usage");
  const title = useTranslations("clinics.tab")("usage");
  const u = c.profile.usage;
  const limits = must(state.plans.find((p) => p.id === c.subscription?.planId) ?? state.plans[0], "plan");
  const gb = (mb: number) => `⁦${f.number(mb / 1024)} GB⁩`;
  const rows = [
    { key: "storage", used: u.storageMb, limit: limits.storageMb, show: gb },
    { key: "doctors", used: u.doctors, limit: limits.doctors, show: f.number },
    { key: "branches", used: u.branches, limit: limits.branches, show: f.number },
  ] as const;
  return (
    <Panel id="usage" title={title}>
      <ul className="grid gap-6">
        {rows.map(({ key, used, limit, show }) => {
          const full = used >= limit;
          return (
            <li key={key}>
              <div className="flex flex-wrap justify-between gap-x-4"><span>{t(key)}</span><span className="font-medium tabular-nums">{t("of", { used: show(used), limit: show(limit) })}</span></div>
              <div aria-hidden className="mt-1.5 h-3 overflow-hidden rounded-sm bg-sky"><div className="h-full bg-chart" style={{ width: `${Math.min(100, (used / (limit || 1)) * 100)}%` }} /></div>
              <p className="mt-1 text-sm text-muted">{full ? t("full") : t("left", { v: show(limit - used) })}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 max-w-[70ch] text-sm text-muted">{t("assumed")}</p>
    </Panel>
  );
}

function LogList({ state, c, f, limit }: Ctx & { limit?: number }) {
  const t = useTranslations("clinics.log");
  // الإلغاء الإداري له سطر بسببه ومنفّذه، فلا يتكرر معه حدث الاشتراك نفسه.
  const audited = new Set(state.audit.filter((a) => a.clinicId === c.id && (a.kind === "cancel_subscription" || a.kind === "create")).map((a) => a.at));
  const all = [
    ...state.overview.events.filter((e) => e.clinicId === c.id && !audited.has(e.at)).map((e) => ({ ...e, actor: null, reason: null })),
    ...state.audit.filter((a) => a.clinicId === c.id),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
  if (!all.length) return <Empty>{t("empty")}</Empty>;
  return (
    <ol>
      {all.map((e) => (
        <li key={e.id} className="flex flex-wrap justify-between gap-x-6 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className={e.actor ? "font-medium" : undefined}>{t(e.kind as "create")}</p>
            {e.actor && <p className="text-sm text-muted">{t("by", { actor: `⁨${e.actor}⁩` })}</p>}
            {e.reason && <p className="max-w-[65ch] text-sm break-words">{t("reason", { reason: `⁨${e.reason}⁩` })}</p>}
          </div>
          <time dateTime={e.at} className="text-sm text-muted">{f.stamp(e.at)}</time>
        </li>
      ))}
    </ol>
  );
}

function SupportTab({ state, c, f }: Ctx) {
  const t = useTranslations("clinics.support");
  const title = useTranslations("clinics.tab")("support");
  const tickets = state.tickets.filter((k) => k.clinicId === c.id);
  return (
    <Panel id="support" title={title}>
      {tickets.length === 0 ? <Empty>{t("empty")}</Empty> : (
        <ul>
          {tickets.map((k) => (
            <li key={k.id} className="border-t border-line/50 first:border-0">
              <Link href={`/owner/support/${k.id}`} className="-mx-3 flex flex-wrap items-center gap-x-5 gap-y-1 rounded-xl px-3 py-3 hover:bg-sky/50 active:bg-sky">
                <span className="min-w-0 flex-1 basis-60"><span className="block font-medium"><bdi>{k.subject}</bdi></span><span className="text-sm text-muted">{t("since", { at: f.stamp(k.openedAt) })}</span></span>
                <span>{t(k.priority)}</span><Status tone={k.status === "open" ? "bad" : k.status === "waiting" ? "pending" : "off"}>{t(k.status)}</Status>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function StateTab({ state, c, actor }: Ctx & { actor: Actor }) {
  const t = useTranslations("clinics");
  return (
    <Panel id="state" title={t("tab.state")}>
      <p>{t("state.now", { v: t(`account.${c.profile.account}`) })}</p>
      <p className="mt-1 mb-6 max-w-[70ch] text-muted">{t("state.note")}</p>
      <ActionList clinicId={c.id} code={c.profile.code} items={actionKinds.map((kind) => ({ kind, block: blockedBy(state, c.id, kind, actor) }))} />
    </Panel>
  );
}
