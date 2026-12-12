import {
  BookOpen, Bug, CircleHelp, ExternalLink, Headset, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { setLocaleAction } from "@/app/(auth)/actions";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { Panel, ReadyPill, SoonForm, SoonPill } from "@/features/clinic-website/ui";
import { SETTINGS_SOON } from "./soon";
export { SETTINGS_ICONS } from "./icons";

export type Tx = (key: string, vars?: Record<string, string | number>) => string;
type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;


const input = cn(field, "text-base");
const LANGS = { de: "Deutsch", en: "English", ar: "العربية" } as const;
const TIMEZONES = ["Europe/Berlin", "Europe/Vienna", "Europe/Zurich", "Europe/London", "Asia/Riyadh", "Asia/Dubai", "Africa/Cairo", "Asia/Amman", "Asia/Damascus", "UTC"];
const CURRENCIES = ["EUR", "CHF", "GBP", "USD", "AED", "SAR", "EGP", "JOD"];
const withCurrent = (list: string[], v: string) => (list.includes(v) ? list : [v, ...list]);

function F({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={cn("grid min-w-0 content-start gap-1 text-sm text-muted", wide && "sm:col-span-2")}>
      {label}{children}{hint && <span className="text-xs">{hint}</span>}
    </label>
  );
}

/** A disabled block inside a working page, for the parts of it that have no backend yet. */
export function SoonBlock({ t, title, spec }: { t: Tx; title: string; spec: keyof typeof SETTINGS_SOON }) {
  return (
    <div className="grid gap-2">
      <h2 className="text-lg font-semibold">{title}</h2>
      <SoonForm spec={SETTINGS_SOON[spec]!} label={(k) => t(`cs.${k}`)} note={t("site.soonNote")} soon={t("site.soon")} />
    </div>
  );
}

type Clinic = {
  name: string; timezone: string; defaultLocale: string; currency: string; contactEmail: string | null; contactPhone: string | null;
  bookingLeadMinutes: number; bookingHorizonDays: number; slotIntervalMinutes: number; cancelNoticeHours: number;
};

export function GeneralSection({ t, c, save, msgs }: { t: Tx; c: Clinic; save: Act; msgs: FormMessages }) {
  return (
    <div className="grid gap-6">
      <Panel>
        <ActionForm action={save} messages={msgs} className="grid gap-6">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-semibold">{t("cs.general.identity")}</legend>
            <F label={t("common.name")} wide><input name="name" required minLength={2} maxLength={120} defaultValue={c.name} className={input} /></F>
            <F label={t("settings.contactEmail")}><input name="contactEmail" type="email" dir="ltr" defaultValue={c.contactEmail ?? ""} className={input} /></F>
            <F label={t("settings.contactPhone")}><input name="contactPhone" type="tel" dir="ltr" maxLength={40} defaultValue={c.contactPhone ?? ""} className={input} /></F>
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 font-semibold">{t("cs.general.booking")}</legend>
            <F label={t("settings.lead")}><input name="bookingLeadMinutes" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={5} dir="ltr" defaultValue={c.bookingLeadMinutes} className={input} /></F>
            <F label={t("settings.horizon")}><input name="bookingHorizonDays" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={5} dir="ltr" defaultValue={c.bookingHorizonDays} className={input} /></F>
            <F label={t("settings.interval")}>
              <select name="slotIntervalMinutes" defaultValue={c.slotIntervalMinutes} className={input}>{[5, 10, 15, 20, 30, 60].map((n) => <option key={n}>{n}</option>)}</select>
            </F>
            <F label={t("cs.general.cancelNotice")} hint={t("cs.general.cancelNoticeHint")}><input name="cancelNoticeHours" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={5} dir="ltr" defaultValue={c.cancelNoticeHours} className={input} /></F>
          </fieldset>
          <div><SubmitButton className={button("primary", "rounded-full")}>{t("common.save")}</SubmitButton></div>
        </ActionForm>
      </Panel>
      <SoonBlock t={t} title={t("cs.f.logo")} spec="logo" />
    </div>
  );
}

export function LocalizationSection({ t, c, save, msgs }: { t: Tx; c: Clinic; save: Act; msgs: FormMessages }) {
  return (
    <div className="grid gap-6">
      <Panel>
        <ActionForm action={save} messages={msgs} className="grid gap-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <F label={t("common.timezone")} hint={t("cs.loc.tzHint")}>
              <select name="timezone" defaultValue={c.timezone} dir="ltr" className={input}>{withCurrent(TIMEZONES, c.timezone).map((z) => <option key={z} value={z}>{z.replace("_", " ")}</option>)}</select>
            </F>
            <F label={t("cs.loc.defaultLocale")} hint={t("cs.loc.localeHint")}>
              <select name="defaultLocale" defaultValue={c.defaultLocale} className={input}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k} lang={k}>{v}</option>)}</select>
            </F>
            <F label={t("settings.currency")} hint={t("cs.loc.currencyHint")}>
              <select name="currency" defaultValue={c.currency} dir="ltr" className={input}>{withCurrent(CURRENCIES, c.currency).map((x) => <option key={x}>{x}</option>)}</select>
            </F>
          </div>
          <div><SubmitButton className={button("primary", "rounded-full")}>{t("common.save")}</SubmitButton></div>
        </ActionForm>
      </Panel>
      <SoonBlock t={t} title={t("cs.loc.formats")} spec="format" />
    </div>
  );
}

export function StatusSection({ t, status, publishedAt, versions, domains, liveUrl, websiteHref, previewHref }: {
  t: Tx; status: "open" | "locked" | "unpaid"; publishedAt: string | null; versions: number; domains: { total: number; verified: number };
  liveUrl: string | null; websiteHref: string; previewHref: string;
}) {
  const tone = status === "open" ? "bg-good text-good-ink" : "bg-warn text-warn-ink";
  const facts: [string, ReactNode][] = [
    [t("cs.status.published"), publishedAt ?? t("web.notPublished")],
    [t("cs.status.versions"), <span key="v" className="tabular-nums">{versions}</span>],
    [t("cs.status.domains"), <span key="d" className="tabular-nums">{t("cs.status.domainsValue", { verified: domains.verified, total: domains.total })}</span>],
    [t("cs.status.address"), liveUrl ? <a key="u" href={liveUrl} target="_blank" rel="noreferrer" dir="ltr" className="break-all text-primary underline-offset-4 hover:underline">{liveUrl.replace(/^https?:\/\//, "")}</a> : "—"],
  ];
  return (
    <div className="grid gap-6">
      <Panel>
        <div className="flex flex-wrap items-center gap-3" data-testid="cs-site-status">
          <span className={cn("inline-flex min-h-9 items-center gap-2 rounded-full px-4 font-semibold", tone)}>
            <span aria-hidden className="size-2 rounded-full bg-current" />{t(`cs.status.${status}`)}
          </span>
          <p className="text-muted">{t(`cs.status.${status}.note`)}</p>
        </div>
        <dl className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="break-words">{value}</dd></div>)}
        </dl>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={websiteHref} className={button("primary", "rounded-full")}>{t("cs.status.manage")}</Link>
          <a href={previewHref} target="_blank" rel="noreferrer" className={button("quiet", "rounded-full")}>{t("web.preview")}<ExternalLink aria-hidden className="ms-2 size-4" /></a>
        </div>
      </Panel>
      <SoonBlock t={t} title={t("cs.status.maintenance")} spec="maintenance" />
    </div>
  );
}

export function LanguageSection({ t, current, next, clinicLocale, siteLocales, localizationHref, editorHref }: {
  t: Tx; current: string; next: string; clinicLocale: string; siteLocales: string[] | null; localizationHref?: string; editorHref?: string;
}) {
  const name = (l: string) => LANGS[l as keyof typeof LANGS] ?? l;
  return (
    <div className="grid gap-4 @min-[56rem]:grid-cols-2">
      <Panel title={t("cs.lang.mine")} className="@min-[56rem]:col-span-2">
        <p className="mb-4 text-muted">{t("cs.lang.mineNote")}</p>
        <form action={setLocaleAction} className="grid gap-2 sm:grid-cols-3" data-testid="cs-lang">
          <input type="hidden" name="next" value={next} />
          {Object.entries(LANGS).map(([l, label]) => (
            <button key={l} name="locale" value={l} type="submit" lang={l} aria-pressed={l === current}
              className={cn("flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border px-5 text-start transition-colors",
                l === current ? "border-primary bg-sky/60 font-semibold ring-1 ring-primary" : "border-field hover:bg-sky/30")}>
              {label}{l === current && <span className="text-sm font-normal text-primary">{t("cs.lang.active")}</span>}
            </button>
          ))}
        </form>
      </Panel>
      <Panel title={t("cs.lang.clinic")}>
        <p className="text-2xl font-semibold" lang={clinicLocale}>{name(clinicLocale)}</p>
        <p className="mt-1 text-sm text-muted">{t("cs.lang.clinicNote")}</p>
        {localizationHref && <Link href={localizationHref} className={button("quiet", "mt-4 rounded-full")}>{t("cs.lang.change")}</Link>}
      </Panel>
      <Panel title={t("cs.lang.site")}>
        {siteLocales ? (
          <ul className="flex flex-wrap gap-2">{siteLocales.map((l) => <li key={l} lang={l} className="rounded-full bg-sky px-3 py-1 text-sm">{name(l)}</li>)}</ul>
        ) : <p className="text-muted">{t("state.noPermission")}</p>}
        <p className="mt-2 text-sm text-muted">{t("cs.lang.siteNote")}</p>
        {editorHref && <Link href={editorHref} className={button("quiet", "mt-4 rounded-full")}>{t("cs.lang.edit")}</Link>}
      </Panel>
    </div>
  );
}

export function SupportSection({ t, whatsapp }: { t: Tx; whatsapp: string | null }) {
  const card = (Icon: LucideIcon, key: string, ready: boolean, body: ReactNode) => (
    <Panel key={key} className="grid content-start gap-3">
      <div className="flex items-start gap-3">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", ready ? "bg-sky text-primary" : "bg-ground text-muted")}><Icon aria-hidden className="size-5" /></span>
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold">{t(`cs.sup.${key}`)}{ready ? <ReadyPill text={t("site.ready")} /> : <SoonPill text={t("site.soon")} />}</h2>
          <p className="text-sm text-muted">{t(`cs.sup.${key}.desc`)}</p>
        </div>
      </div>
      {body}
    </Panel>
  );
  const off = (label: string) => <button type="button" disabled className={button("quiet", "w-fit cursor-not-allowed rounded-full opacity-60")}>{label}</button>;
  return (
    <div className="grid gap-6">
      <div className="grid gap-4 @min-[48rem]:grid-cols-3">
        {card(CircleHelp, "center", false, off(t("cs.sup.center.btn")))}
        {card(BookOpen, "docs", false, off(t("cs.sup.docs.btn")))}
        {card(Headset, "contact", true, (
          <div className="flex flex-wrap gap-2">
            <a href="/contact" target="_blank" rel="noreferrer" className={button("primary", "rounded-full")} data-testid="cs-contact">{t("cs.sup.contact.btn")}<ExternalLink aria-hidden className="ms-2 size-4" /></a>
            {whatsapp ? <a href={whatsapp} target="_blank" rel="noreferrer" className={button("quiet", "rounded-full")}>WhatsApp</a> : off("WhatsApp")}
          </div>
        ))}
      </div>
      <div className="grid gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Bug aria-hidden className="size-5 text-muted" />{t("cs.sup.report")}</h2>
        <p className="text-sm text-muted">{t("cs.sup.report.desc")}</p>
        <SoonForm spec={SETTINGS_SOON.report!} label={(k) => t(`cs.${k}`)} note={t("site.soonNote")} soon={t("site.soon")} />
      </div>
    </div>
  );
}

const pill = (tone: "good" | "warn" | "muted", text: string) => (
  <span className={cn("inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
    tone === "good" ? "bg-good text-good-ink" : tone === "warn" ? "bg-warn text-warn-ink" : "bg-ground text-muted")}>{text}</span>
);

export type PlanView = {
  current: { name: string; key: string; status: string; usable: boolean; trialUntil: string | null };
  limits: { key: string; value: string }[];
  plans: { key: string; name: string; price: string; current: boolean; choose?: Act }[];
  configured: boolean;
};

export function PlanSection({ t, v, msgs }: { t: Tx; v: PlanView; msgs: FormMessages }) {
  const status = v.current.status === "trialing" ? "trialing" : v.current.usable ? "active" : "inactive";
  return (
    <div className="grid gap-6">
      <Panel>
        <div className="flex flex-wrap items-center gap-3" data-testid="cs-plan-current">
          <p className="text-sm text-muted">{t("billing.plan")}</p>
          <p className="w-full text-3xl font-semibold">{v.current.name}</p>
          {pill(status === "inactive" ? "warn" : status === "trialing" ? "muted" : "good", t(`cs.plan.status.${status}`))}
          {v.current.trialUntil && <span className="text-sm text-muted">{t("billing.trialUntil", { date: v.current.trialUntil })}</span>}
        </div>
        <h2 className="mt-6 mb-3 font-semibold">{t("billing.limits")}</h2>
        <dl className="grid grid-cols-2 gap-3 @min-[56rem]:grid-cols-3">
          {v.limits.map((l) => (
            <div key={l.key} className="rounded-2xl bg-ground/60 px-4 py-3"><dt className="text-sm text-muted">{t(`feature.${l.key}`)}</dt><dd className="text-lg font-semibold tabular-nums">{l.value}</dd></div>
          ))}
        </dl>
      </Panel>
      {!v.configured && <p className="rounded-2xl bg-warn px-5 py-3 text-warn-ink">{t("billing.notConfigured")}</p>}
      <div className="grid gap-4 @min-[48rem]:grid-cols-3">
        {v.plans.map((p) => (
          <Panel key={p.key} className={cn("grid content-start gap-3", p.current && "ring-2 ring-primary")}>
            <h2 className="flex items-center justify-between gap-2 text-lg font-semibold">{p.name}{p.current && pill("good", t("cs.plan.yours"))}</h2>
            <p><span className="text-2xl font-semibold tabular-nums">{p.price}</span> <span className="text-sm text-muted">{t("billing.perMonth")}</span></p>
            {!p.current && (p.choose
              ? <ActionForm action={p.choose} messages={msgs} className=""><SubmitButton className={button("primary", "w-full rounded-full")}>{t("billing.choose")}</SubmitButton></ActionForm>
              : <button type="button" disabled className={button("quiet", "w-full cursor-not-allowed rounded-full opacity-60")}>{t("billing.choose")}</button>)}
          </Panel>
        ))}
      </div>
    </div>
  );
}

export type InvoiceView = { id: string; date: string; amount: string; status: string; url: string | null };

export function BillingSection({ t, invoices, portal, msgs }: { t: Tx; invoices: InvoiceView[]; portal?: Act; msgs: FormMessages }) {
  return (
    <div className="grid gap-6">
      <Panel title={t("cs.billing.method")}>
        <p className="mb-4 text-muted">{t("cs.billing.methodNote")}</p>
        {portal
          ? <ActionForm action={portal} messages={msgs} className=""><SubmitButton className={button("primary", "rounded-full")}>{t("billing.portal")}</SubmitButton></ActionForm>
          : <p className="text-sm text-muted">{t("cs.billing.noCustomer")}</p>}
      </Panel>
      <Panel title={t("billing.invoices")}>
        {invoices.length === 0 ? <p className="text-muted">{t("cs.billing.noInvoices")}</p> : (
          <ul className="grid" data-testid="cs-invoices">
            {invoices.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 py-3 first:border-0 first:pt-0">
                <span className="tabular-nums">{i.date}</span>
                <span className="flex items-center gap-3">
                  <span className="font-semibold tabular-nums">{i.amount}</span>
                  {pill(i.status === "paid" ? "good" : i.status === "open" ? "warn" : "muted", t(`cs.invoice.${["paid", "open", "void", "uncollectible", "draft"].includes(i.status) ? i.status : "other"}`))}
                  {i.url && <a href={i.url} target="_blank" rel="noreferrer" className="text-sm text-primary underline-offset-4 hover:underline">{t("cs.billing.pdf")}</a>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <SoonBlock t={t} title={t("cs.billing.details")} spec="billingDetails" />
    </div>
  );
}

export type MemberView = { id: string; name: string; email: string; role: string; active: boolean; you: boolean };

export function UsersSection({ t, members, invites, limit, manageHref }: {
  t: Tx; members: MemberView[]; invites: { id: string; email: string; role: string; expires: string }[]; limit: string; manageHref: string;
}) {
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted">{t("cs.users.count", { n: members.filter((m) => m.active).length, limit })}</p>
        <Link href={manageHref} className={button("primary", "rounded-full")}>{t("cs.users.manage")}</Link>
      </div>
      <Panel title={t("staff.members")}>
        <ul className="grid" data-testid="cs-members">
          {members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line/60 py-3 first:border-0 first:pt-0">
              <span className="min-w-0">
                <span className="font-medium"><bdi>{m.name}</bdi>{m.you && <span className="text-sm font-normal text-muted"> · {t("cs.users.you")}</span>}</span>
                <bdi dir="ltr" className="block truncate text-sm text-muted rtl:text-end">{m.email}</bdi>
              </span>
              <span className="flex items-center gap-2">
                <span className="text-sm">{m.role}</span>
                {pill(m.active ? "good" : "muted", t(m.active ? "cs.users.active" : "cs.users.disabled"))}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title={t("cs.users.invites")}>
        {invites.length === 0 ? <p className="text-muted">{t("cs.users.noInvites")}</p> : (
          <ul className="grid">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line/60 py-3 first:border-0 first:pt-0">
                <bdi dir="ltr">{i.email}</bdi>
                <span className="text-sm text-muted">{i.role} · {t("cs.users.expires", { date: i.expires })}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
