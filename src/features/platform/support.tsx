import Link from "next/link";
import { useTranslations } from "next-intl";
import type { z } from "zod";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { DataTable } from "@/components/ui/data-table";
import { Match } from "@/components/ui/match";
import { Pager } from "@/components/ui/pager";
import { Empty, Panel } from "@/components/ui/panel";
import { Status, type Tone } from "@/components/ui/status";
import { UrlFilters } from "@/components/ui/url-filters";
import { Results } from "@/features/billing/shared";
import type { State, Ticket } from "@/features/clinics/contract";
import { locales } from "@/i18n/config";
import { buildHref } from "@/lib/url";
import { cn } from "@/lib/utils";
import { priorities, ticketStatuses, type ReplyTemplate } from "./contract";
import { ConfirmAction, PlatformForm, type Field } from "./form";
import { queryTickets, type ticketFilters } from "./query";
import { ReplyForm } from "./reply-form";
import { Head, may, Row, textLink, useFormat, type PageProps } from "./shell";

const base = "/owner/support";
const statusTone: Record<Ticket["status"], Tone> = { open: "bad", waiting: "pending", solved: "good" };
const assignable = (state: State) => state.platform.roles.filter((r) => r.role !== "auditor").map((r) => state.platform.persons.find((p) => p.id === r.personId)!).filter((p) => p && !p.locked);

export function TicketsPage({ state, filters }: PageProps & { filters: z.infer<typeof ticketFilters> }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const result = queryTickets(state, filters);
  const name = (id: string) => state.platform.persons.find((p) => p.id === id)?.name;
  return (
    <div className="@container">
      <Head group="support" current="support" state={state} />
      <div className="mt-4">
        <UrlFilters
          base={base}
          values={filters}
          label={t("common.filters")}
          search={t("support.search")}
          controls={[
            { type: "select", name: "status", label: t("common.status"), any: t("common.any"), options: ticketStatuses.map((s) => [s, t(`ticketStatus.${s}`)]) },
            { type: "select", name: "priority", label: t("support.priority"), any: t("common.any"), options: priorities.map((p) => [p, t(`priority.${p}`)]) },
            { type: "select", name: "assignee", label: t("support.assignee"), any: t("common.any"), options: [["none", t("support.unassigned")], ...assignable(state).map((p): [string, string] => [p.id, p.name])] },
          ]}
        />
      </div>
      <Results total={result.total} filtered={Boolean(filters.q || filters.status || filters.priority || filters.assignee)} base={base} none={t("support.none")} f={f}>
        <p className="mb-3 text-sm text-muted">{t("support.oldest")}</p>
        <DataTable
          label={t("nav.support")}
          columns={([["subject", t("support.subject")], ["priority", t("support.priority")], ["status", t("common.status")], ["assignee", t("support.assignee")], ["opened", t("support.opened")]] satisfies [string, string][]).map(([key, label]) => ({ key, label }))}
          rows={result.rows.map((x) => ({
            id: x.id,
            cells: [
              <><Link href={`${base}/${x.id}`} className={cn("inline-block py-0.5 font-medium", textLink)}><bdi><Match text={x.subject} q={filters.q} /></bdi></Link><span className="block text-muted"><bdi><Match text={x.clinicName} q={filters.q} /></bdi></span></>,
              <span key="p" className={x.priority === "urgent" || x.priority === "high" ? "font-medium" : undefined}>{t(`priority.${x.priority}`)}</span>,
              <Status key="s" tone={statusTone[x.status]}>{t(`ticketStatus.${x.status}`)}</Status>,
              x.assignee ? <bdi key="a">{name(x.assignee)}</bdi> : <span key="a" className="text-muted">{t("support.unassigned")}</span>,
              <time key="o" dateTime={x.openedAt}>{f.stamp(x.openedAt)}</time>,
            ],
          }))}
        />
        <Pager page={result.page} pages={result.pages} number={f.number} to={(page) => buildHref(base, filters, { page })} />
      </Results>
    </div>
  );
}

export function TicketPage({ state, actor, ticket: x }: PageProps & { ticket: Ticket }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const clinic = state.overview.clinics.find((c) => c.id === x.clinicId);
  const messages = state.platform.messages[x.id] ?? [];
  const allowed = may(actor, "ticket_update");
  return (
    <div className="@container">
      <Breadcrumbs label={t("nav.sections")} parent={{ href: base, text: t("nav.support") }} current={x.subject} />
      <header className="mt-1 mb-5">
        <h1 className="text-3xl font-semibold break-words"><bdi>{x.subject}</bdi></h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
          <Status tone={statusTone[x.status]}>{t(`ticketStatus.${x.status}`)}</Status>
          <Link href={`/owner/clinics/${x.clinicId}/support`} className={cn("inline-block py-0.5", textLink)}><bdi>{clinic?.name}</bdi></Link>
          <span className="text-muted">{t("support.opened")} {f.stamp(x.openedAt)}</span>
        </p>
      </header>
      <div className="grid items-start gap-4 @min-[52rem]:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-4">
          <Panel id="conversation" title={t("support.conversation")}>
            <ol className="grid gap-4">
              {messages.map((m) => (
                <li key={m.id} className={cn("max-w-[65ch] rounded-2xl px-4 py-3", m.from === "team" ? "ms-auto bg-sky" : "me-auto bg-ground")}>
                  <p className="text-sm text-muted">{m.from === "team" ? <bdi>{m.author}</bdi> : <bdi>{clinic?.name}</bdi>}{t("common.comma")}<time dateTime={m.at}>{f.stamp(m.at)}</time></p>
                  <p dir="auto" className="break-words whitespace-pre-line">{m.body}</p>
                </li>
              ))}
            </ol>
          </Panel>
          <Panel id="reply" title={t("support.reply")}>
            <ReplyForm id={x.id} allowed={may(actor, "ticket_reply")} templates={state.platform.replies.filter((r) => !r.archived).map(({ id, name, body }) => ({ id, name, body }))} />
          </Panel>
        </div>
        <Panel id="manage" title={t("support.manage")}>
          <PlatformForm
            cmd="ticket_update"
            hidden={{ id: x.id }}
            allowed={allowed}
            submit={t("common.save")}
            done={t("common.saved")}
            fields={[
              { name: "priority", label: t("support.priority"), type: "select", value: x.priority, options: priorities.map((p) => [p, t(`priority.${p}`)]) },
              { name: "status", label: t("common.status"), type: "select", value: x.status, options: ticketStatuses.map((s) => [s, t(`ticketStatus.${s}`)]) },
              { name: "assignee", label: t("support.assignee"), type: "select", value: state.platform.assignees[x.id] ?? "", options: [["", t("support.unassigned")], ...assignable(state).map((p): [string, string] => [p.id, p.name])] },
            ]}
          />
        </Panel>
      </div>
    </div>
  );
}

export function RepliesPage({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const rows = state.platform.replies.filter((r) => !r.archived);
  const allowed = may(actor, "reply_save");
  const fields = (r?: ReplyTemplate): Field[] => [
    { name: "name", label: t("replies.name"), type: "text", value: r?.name ?? "" },
    { name: "locale", label: t("replies.locale"), type: "select", value: r?.locale ?? "ar", options: locales.map((l) => [l, t(`locale.${l}`)]) },
    { name: "body", label: t("replies.body"), type: "textarea", value: r?.body ?? "", wide: true },
  ];
  return (
    <div className="@container">
      <Head group="support" current="replies" state={state} />
      <Panel id="replies" title={t("nav.replies")} className="mt-4">
        {rows.length === 0 ? <Empty>{t("replies.none")}</Empty> : (
          <ul>
            {rows.map((r) => (
              <Row key={r.id} action={<ConfirmAction cmd="reply_archive" act="reply_archive" hidden={{ id: r.id }} allowed={allowed} name={r.name} />}>
                <h3 className="font-medium"><bdi>{r.name}</bdi> <span className="text-sm font-normal text-muted">{t(`locale.${r.locale}`)}</span></h3>
                <p dir="auto" className="mt-1 max-w-[65ch] whitespace-pre-line text-muted">{r.body}</p>
                {allowed && (
                  <details className="mt-2">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center text-primary underline-offset-4 hover:underline">{t("common.edit")}<span className="sr-only">: {r.name}</span></summary>
                    <div className="mt-2"><PlatformForm cmd="reply_save" hidden={{ id: r.id }} fields={fields(r)} submit={t("common.save")} done={t("common.saved")} columns /></div>
                  </details>
                )}
              </Row>
            ))}
          </ul>
        )}
      </Panel>
      <Panel id="new-reply" title={t("replies.add")} className="mt-4">
        <PlatformForm cmd="reply_save" fields={fields()} submit={t("replies.add")} done={t("common.saved")} allowed={allowed} columns />
      </Panel>
    </div>
  );
}
