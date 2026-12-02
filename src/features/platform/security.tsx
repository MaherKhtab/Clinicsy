import { ShieldAlert, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { DataTable } from "@/components/ui/data-table";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Empty, Panel } from "@/components/ui/panel";
import { Status } from "@/components/ui/status";
import { UrlFilters } from "@/components/ui/url-filters";
import { Results } from "@/features/billing/shared";
import { brokenAt } from "@/lib/audit-chain";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { rolePermissions } from "./contract";
import { ConfirmAction } from "./form";
import { areas, queryLog, type logFilters } from "./query";
import { Head, may, Row, textLink, useFormat, type PageProps } from "./shell";

const base = "/owner/security";

export function LogPage({ state, filters }: PageProps & { filters: z.infer<typeof logFilters> }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const result = queryLog(state, filters);
  const broken = brokenAt(state.audit);
  const Icon = broken ? ShieldAlert : ShieldCheck;
  return (
    <div className="@container">
      <Head group="security" current="log" state={state} />
      {state.audit.length > 0 && (
        <section aria-labelledby="chain" className={cn("mt-4 flex gap-4 rounded-2xl p-5 sm:p-6", broken ? "bg-bad text-bad-ink" : "bg-good text-good-ink")}>
          <Icon aria-hidden className="mt-0.5 size-6 shrink-0" strokeWidth={1.75} />
          <div>
            <h2 id="chain" className="font-semibold">{broken ? t("security.broken", { v: f.number(broken) }) : t("security.intact")}</h2>
            <p className="max-w-[70ch]">{broken ? t("security.brokenBody") : t("security.intactBody", { v: f.number(state.audit.length) })}</p>
          </div>
        </section>
      )}
      <div className="mt-4">
        <UrlFilters
          base={base}
          values={filters}
          label={t("common.filters")}
          search={t("security.search")}
          controls={[
            { type: "select", name: "area", label: t("security.area"), any: t("common.any"), options: areas.map((a) => [a, t(`area.${a}`)]) },
            { type: "date", name: "from", label: t("common.from") },
            { type: "date", name: "to", label: t("common.to") },
          ]}
        />
      </div>
      <Results total={result.total} filtered={Boolean(filters.q || filters.area || filters.from || filters.to)} base={base} none={t("security.none")} f={f}>
        <DataTable
          label={t("nav.log")}
          columns={(["event", "target", "actor", "at"] as const).map((key) => ({ key, label: t(`security.${key}`) }))}
          rows={result.rows.map((e) => ({
            id: e.id,
            cells: [
              <span key="k" className="font-medium">{t(`kind.${e.kind}`)}</span>,
              e.clinicId ? <Link key="t" href={`/owner/clinics/${e.clinicId}/log`} className={cn("inline-block py-0.5", textLink)}><bdi><Match text={e.shown} q={filters.q} /></bdi></Link> : <bdi key="t" className="[overflow-wrap:anywhere]"><Match text={e.shown} q={filters.q} /></bdi>,
              <><bdi><Match text={e.actor} q={filters.q} /></bdi>{e.reason && <span className="block max-w-[45ch] text-muted [overflow-wrap:anywhere]"><bdi><Match text={e.reason} q={filters.q} /></bdi></span>}</>,
              <time key="at" dateTime={e.at} className="text-muted">{f.stamp(e.at)}</time>,
            ],
          }))}
        />
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => buildHref(base, filters, { page })} />
      </Results>
    </div>
  );
}

export function AlertsPage({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const a = useTranslations("overview.alerts");
  const f = useFormat(state);
  const { acks, logins, persons } = state.platform;
  const failed = persons.map((p) => ({ ...p, n: logins.filter((l) => l.personId === p.id && l.kind === "failed").length })).filter((p) => p.n > 0);
  return (
    <div className="@container">
      <Head group="security" current="alerts" state={state} />
      <Panel id="alerts" title={t("nav.alerts")} className="mt-4">
        {state.overview.alerts.length === 0 ? <Empty>{t("security.noAlerts")}</Empty> : (
          <ul>
            {state.overview.alerts.map((x) => {
              const ack = acks[x.id];
              const title = x.kind === "jobs_failed" ? a("jobs_failed", { v: f.number(x.count) }) : a("error_rate", { v: f.number(x.percent) });
              return (
                <Row key={x.id} action={!ack && <ConfirmAction cmd="alert_ack" act="alert_ack" hidden={{ id: x.id }} look="primary" allowed={may(actor, "alert_ack")} name={title} />}>
                  <h3 className="font-medium">{title}</h3>
                  {x.kind === "error_rate" && <p>{a("usual", { v: f.number(x.usualPercent) })}</p>}
                  <p className="text-sm text-muted">{a("since", { at: f.stamp(x.since) })}</p>
                  <p className="mt-1"><Status tone={ack ? "good" : "bad"}>{ack ? t("security.taken", { actor: ack.actor, at: f.stamp(ack.at) }) : t("security.open")}</Status></p>
                </Row>
              );
            })}
          </ul>
        )}
      </Panel>
      <Panel id="failed" title={t("security.failedLogins")} className="mt-4">
        {failed.length === 0 ? <Empty>{t("security.noFailed")}</Empty> : (
          <ul>{failed.map((p) => (
            <Row key={p.id} action={p.locked && <Status tone="bad">{t("users.locked")}</Status>}>
              <Link href={`/owner/users/${p.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi>{p.name}</bdi></Link>
              <span className="block text-muted">{t("security.attempts", { v: f.number(p.n) })}</span>
            </Row>
          ))}</ul>
        )}
      </Panel>
    </div>
  );
}

export function AccessPage({ state }: PageProps) {
  const t = useTranslations("platform");
  return (
    <div className="@container">
      <Head group="security" current="access" state={state} />
      <Panel id="team" title={t("security.team")} className="mt-4">
        <ul>
          {state.platform.roles.map((r) => {
            const p = state.platform.persons.find((x) => x.id === r.personId);
            if (!p) return null;
            const list = rolePermissions[r.role].map((x) => t(`platformPermission.${x.split(".")[1]}`));
            return (
              <Row key={p.id} action={!p.mfa && <Status tone="bad">{t("security.noMfa")}</Status>}>
                <Link href={`/owner/users/${p.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi>{p.name}</bdi></Link>
                <span className="block text-muted">{t(`platformRole.${r.role}`)}</span>
                {list.length ? <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{list.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="mt-2">{t("security.readOnly")}</p>}
              </Row>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
