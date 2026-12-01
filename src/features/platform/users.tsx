import { Check, Minus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { DataTable } from "@/components/ui/data-table";
import { Facts } from "@/components/ui/facts";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Empty, Panel } from "@/components/ui/panel";
import { Status } from "@/components/ui/status";
import { UrlFilters } from "@/components/ui/url-filters";
import { Results } from "@/features/billing/shared";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { membershipsOf } from "./commands";
import { clinicPermissions, clinicRoleHas, clinicRoles, type Person, type Recovery } from "./contract";
import { ConfirmAction } from "./form";
import { queryUsers, type userFilters } from "./query";
import { Head, may, Row, textLink, useFormat, type PageProps } from "./shell";

const base = "/owner/users";

function AccountStatus({ person }: { person: Person }) {
  const t = useTranslations("platform.users");
  return <Status tone={person.locked ? "bad" : "good"}>{t(person.locked ? "locked" : "active")}</Status>;
}
function VerifiedStatus({ person }: { person: Person }) {
  const t = useTranslations("platform.users");
  return <Status tone={person.verifiedAt ? "good" : "pending"}>{t(person.verifiedAt ? "isVerified" : "notVerified")}</Status>;
}

export function UsersPage({ state, filters }: PageProps & { filters: z.infer<typeof userFilters> }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const result = queryUsers(state, filters);
  return (
    <div className="@container">
      <Head group="users" current="users" state={state} />
      <div className="mt-4">
        <UrlFilters
          base={base}
          values={filters}
          label={t("common.filters")}
          search={t("users.search")}
          controls={[
            { type: "select", name: "status", label: t("users.account"), any: t("common.any"), options: (["active", "locked"] as const).map((v) => [v, t(`users.${v}`)]) },
            { type: "select", name: "verified", label: t("users.verified"), any: t("common.any"), options: [["yes", t("users.isVerified")], ["no", t("users.notVerified")]] },
            { type: "select", name: "role", label: t("users.role"), any: t("common.any"), options: [...clinicRoles.map((r): [string, string] => [r, t(`clinicRole.${r}`)]), ["platform", t("users.platform")]] },
          ]}
        />
      </div>
      <Results total={result.total} filtered={Boolean(filters.q || filters.status || filters.verified || filters.role)} base={base} none={t("users.none")} f={f}>
        <DataTable
          label={t("nav.users")}
          columns={(["person", "memberships", "account", "verified", "sessions", "created"] as const).map((key) => ({ key, label: t(`users.${key}`) }))}
          rows={result.rows.map((p) => ({
            id: p.id,
            cells: [
              <>
                <Link href={`${base}/${p.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi><Match text={p.name} q={filters.q} /></bdi></Link>
                <span className="block break-words text-muted [overflow-wrap:anywhere]"><bdi><Match text={p.email} q={filters.q} /></bdi></span>
              </>,
              <>
                {p.platformRole && <span className="block font-medium">{t(`platformRole.${p.platformRole}`)}</span>}
                {p.memberships.slice(0, 2).map((m) => <span key={m.clinicId} className="block"><bdi><Match text={m.clinicName} q={filters.q} /></bdi> <span className="text-muted">({t(`clinicRole.${m.role}`)})</span></span>)}
                {p.memberships.length > 2 && <span className="block text-muted">{t("users.more", { v: f.number(p.memberships.length - 2) })}</span>}
                {!p.platformRole && p.memberships.length === 0 && <span className="text-muted">{t("users.noMemberships")}</span>}
              </>,
              <AccountStatus key="a" person={p} />,
              <VerifiedStatus key="v" person={p} />,
              f.number(p.sessions),
              <time key="c" dateTime={p.createdAt}>{f.near(p.createdAt, state.overview.source.asOf)}</time>,
            ],
          }))}
        />
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => buildHref(base, filters, { page })} />
      </Results>
    </div>
  );
}

const recoveryState = (r: Recovery, now: string) => (r.status === "pending" && r.expiresAt <= now ? "expired" : r.status);

function RecoveryRow({ r, person, state, actor }: PageProps & { r: Recovery; person?: Person }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const now = new Date().toISOString();
  const status = recoveryState(r, now > state.overview.source.asOf ? now : state.overview.source.asOf);
  return (
    <Row action={status === "pending" && <ConfirmAction cmd="recovery_cancel" act="recovery_cancel" hidden={{ id: r.id }} look="danger" allowed={may(actor, "recovery_cancel")} name={person?.name} />}>
      {person && <Link href={`${base}/${person.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi>{person.name}</bdi></Link>}
      <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Status tone={status === "pending" ? "pending" : "off"}>{t(`recoveryStatus.${status}`)}</Status>
        <span className="text-sm text-muted">{t("users.requested", { at: f.stamp(r.at) })}</span>
      </span>
    </Row>
  );
}

export function RecoveryPage({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const rows = [...state.platform.recoveries].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="@container">
      <Head group="users" current="recovery" state={state} />
      <Panel id="recovery" title={t("users.recoveries")} className="mt-4">
        {rows.length === 0 ? <Empty>{t("users.noRecoveries")}</Empty> : <ul>{rows.map((r) => <RecoveryRow key={r.id} r={r} person={state.platform.persons.find((p) => p.id === r.personId)} state={state} actor={actor} />)}</ul>}
      </Panel>
    </div>
  );
}

export function RolesPage({ state }: PageProps) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const count = (role: string) => Object.values(state.profiles).flatMap((p) => p.staff).filter((s) => s.role === role).length;
  const mark = (on: boolean) => (
    <span className="inline-flex items-center gap-2">
      {on ? <Check aria-hidden className="size-5 text-primary" /> : <Minus aria-hidden className="size-5 text-muted" />}
      <span className={on ? undefined : "text-muted"}>{t(on ? "common.yes" : "common.no")}</span>
    </span>
  );
  return (
    <div className="@container">
      <Head group="users" current="roles" state={state} />
      <Panel id="roles" title={t("nav.roles")} className="mt-4">
        <p className="mb-5 max-w-[70ch] text-muted">{t("roles.note")}</p>
        <table className="hidden w-full table-fixed @min-[52rem]:table">
          <thead><tr className="align-top">
            <th scope="col" className="w-[32%]"><span className="sr-only">{t("roles.permission")}</span></th>
            {clinicRoles.map((r) => <th key={r} scope="col" className="px-2 pb-3 text-start font-semibold">{t(`clinicRole.${r}`)}<span className="block text-sm font-normal text-muted">{t("roles.people", { v: f.number(count(r)) })}</span></th>)}
          </tr></thead>
          <tbody>
            {clinicPermissions.map((p) => (
              <tr key={p} className="border-t border-line/50"><th scope="row" className="py-2.5 pe-3 text-start font-normal">{t(`permission.${p}`)}</th>{clinicRoles.map((r) => <td key={r} className="px-2">{mark(clinicRoleHas(r, p))}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <div className="grid gap-8 @min-[52rem]:hidden">
          {clinicRoles.map((r) => (
            <section key={r} aria-label={t(`clinicRole.${r}`)}>
              <h3 className="text-lg font-semibold">{t(`clinicRole.${r}`)}</h3>
              <p className="text-sm text-muted">{t("roles.people", { v: f.number(count(r)) })}</p>
              <ul className="mt-2 list-inside">{clinicPermissions.filter((p) => clinicRoleHas(r, p)).map((p) => <li key={p} className="flex items-center gap-2 border-t border-line/50 py-2"><Check aria-hidden className="size-5 shrink-0 text-primary" />{t(`permission.${p}`)}</li>)}</ul>
            </section>
          ))}
        </div>
      </Panel>
    </div>
  );
}

export function UserPage({ state, actor, person: p }: PageProps & { person: Person }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const { sessions, logins, recoveries, roles } = state.platform;
  const own = sessions.filter((s) => s.personId === p.id);
  const members = membershipsOf(state, p.id);
  const role = roles.find((r) => r.personId === p.id)?.role;
  const events = logins.filter((l) => l.personId === p.id).sort((a, b) => b.at.localeCompare(a.at));
  const requests = recoveries.filter((r) => r.personId === p.id);
  return (
    <div className="@container">
      <Breadcrumbs label={t("nav.sections")} parent={{ href: base, text: t("nav.users") }} current={p.name} />
      <header className="mt-1 mb-5">
        <h1 className="text-3xl font-semibold break-words"><bdi>{p.name}</bdi></h1>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          <div className="flex items-center gap-2"><dt className="text-muted">{t("users.account")}</dt><dd><AccountStatus person={p} /></dd></div>
          <div className="flex items-center gap-2"><dt className="text-muted">{t("users.verified")}</dt><dd><VerifiedStatus person={p} /></dd></div>
        </dl>
      </header>
      <div className="grid gap-4">
        <div className="grid gap-4 @min-[52rem]:grid-cols-2">
          <Panel id="identity" title={t("users.identity")}>
            <Facts items={[
              [t("users.email"), <bdi key="e">{p.email.split("@")[0]}@<wbr /><span className="inline-block max-w-full">{p.email.split("@")[1]}</span></bdi>],
              [t("users.verifiedAt"), p.verifiedAt ? f.fullDay(p.verifiedAt) : t("users.notVerified")],
              [t("users.mfa"), t(p.mfa ? "common.on" : "common.off")],
              [t("users.created"), f.fullDay(p.createdAt)],
              ...(role ? [[t("users.platform"), t(`platformRole.${role}`)] as [string, string]] : []),
            ]} />
          </Panel>
          <Panel id="memberships" title={t("users.membershipTitle")}>
            {members.length === 0 ? <Empty>{t("users.noMemberships")}</Empty> : (
              <ul>{members.map((m) => (
                <Row key={m.clinicId}>
                  <Link href={`/owner/clinics/${m.clinicId}/users`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi>{m.clinicName}</bdi></Link>
                  <span className="block text-muted">{t(`clinicRole.${m.role}`)}{t("common.comma")}{t("users.membershipStatus", { v: t(m.status === "active" ? "users.enabled" : "users.disabled") })}</span>
                </Row>
              ))}</ul>
            )}
          </Panel>
        </div>
        <Panel id="sessions" title={t("users.sessionsTitle")}>
          {own.length === 0 ? <Empty>{t("users.noSessions")}</Empty> : (
            <ul>{own.map((s) => (
              <Row key={s.id} action={s.current ? <span className="text-muted">{t("users.current")}</span> : <ConfirmAction cmd="session_revoke" act="session_revoke" hidden={{ id: s.id }} allowed={may(actor, "session_revoke")} name={s.device} />}>
                <bdi className="font-medium">{s.device}</bdi>
                <span className="block text-sm text-muted">{t("users.since", { at: f.stamp(s.createdAt) })}{t("common.comma")}{t("users.until", { at: f.stamp(s.expiresAt) })}</span>
              </Row>
            ))}</ul>
          )}
          <p className="mt-4 text-sm text-muted">{t("users.sessionsNote")}</p>
        </Panel>
        <div className="grid gap-4 @min-[52rem]:grid-cols-2">
          <Panel id="logins" title={t("users.logins")}>
            {events.length === 0 ? <Empty>{t("users.noLogins")}</Empty> : (
              <ol>{events.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-x-5 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0"><span className={e.kind === "failed" ? "text-bad-ink" : undefined}>{t(`login.${e.kind}`)}</span><time dateTime={e.at} className="text-sm text-muted">{f.stamp(e.at)}</time></li>)}</ol>
            )}
          </Panel>
          <Panel id="recoveries" title={t("users.recoveries")}>
            {requests.length === 0 ? <Empty>{t("users.noRecoveries")}</Empty> : <ul>{requests.map((r) => <RecoveryRow key={r.id} r={r} state={state} actor={actor} />)}</ul>}
          </Panel>
        </div>
        <Panel id="security" title={t("users.security")}>
          {!may(actor, "person_lock") && <p className="mb-4 text-muted">{t("block.permission")}</p>}
          <ul>
            {own.some((s) => !s.current) && <Row action={<ConfirmAction cmd="sessions_revoke_all" act="sessions_revoke_all" hidden={{ id: p.id }} look="danger" allowed={may(actor, "sessions_revoke_all")} />}><h3 className="font-medium">{t("act.sessions_revoke_all.title")}</h3><p className="max-w-[60ch] text-muted">{t("act.sessions_revoke_all.body")}</p></Row>}
            {p.locked
              ? <Row action={<ConfirmAction cmd="person_unlock" act="person_unlock" hidden={{ id: p.id }} look="primary" allowed={may(actor, "person_unlock")} />}><h3 className="font-medium">{t("act.person_unlock.title")}</h3><p className="text-muted">{t("act.person_unlock.body")}</p></Row>
              : <Row action={<ConfirmAction cmd="person_lock" act="person_lock" hidden={{ id: p.id }} confirm={p.email} look="danger" allowed={may(actor, "person_lock") && role !== "owner"} />}><h3 className="font-medium">{t("act.person_lock.title")}</h3><p className="max-w-[60ch] text-muted">{t(role === "owner" ? "block.protected" : "act.person_lock.body")}</p></Row>}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
