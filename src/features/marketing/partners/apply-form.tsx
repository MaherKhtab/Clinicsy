"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";
import { applyPartnerAction } from "@/app/(marketing)/partners/actions";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { cta } from "../home/ui";

const KINDS = ["agency", "it", "consultant", "other"] as const;
const COUNTS = ["none", "1_5", "6_20", "20_plus"] as const;
type Values = Record<string, string>;
type State = { res: NonNullable<ActionState>; values: Values; n: number } | null;

export const field = "mt-2 block w-full rounded-xl border bg-paper px-4 py-3 text-base outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-sky";

/**
 * Partner application → applyPartnerAction → partner_applications (listed in /admin).
 * The server validates; the form keeps what was typed and focuses the first field with an error.
 */
export function ApplyForm() {
  const t = useTranslations("partners.form");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, act, pending] = useActionState<State, FormData>(async (prev, fd) => {
    const res = (await applyPartnerAction(null, fd)) ?? { ok: false };
    const values: Values = {};
    for (const [k, v] of fd.entries()) if (typeof v === "string") values[k] = v;
    return { res, values, n: (prev?.n ?? 0) + 1 };
  }, null);

  const errors = state && !state.res.ok ? (state.res.fieldErrors ?? {}) : {};
  const v = state?.values ?? {};
  const message = (name: string) => {
    if (!(name in errors)) return null;
    if (name === "email" && v.email) return t("errors.email");
    if (name === "website") return t("errors.url");
    if (name === "consent") return t("errors.consent");
    return t("errors.required");
  };

  useEffect(() => {
    if (!state || state.res.ok) return;
    const first = Object.keys(state.res.fieldErrors ?? {})[0];
    const el = first ? formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`) : null;
    el?.focus();
  }, [state]);

  if (state?.res.ok) {
    return (
      <div role="status" className="rounded-3xl border border-line bg-paper p-8">
        <CheckCircle2 className="size-10 text-primary" aria-hidden="true" />
        <h3 className="mt-4 text-2xl font-semibold">{t("doneTitle")}</h3>
        <p className="mt-2 text-muted">{t("doneText")}</p>
        <button type="button" onClick={() => location.reload()} className={cta("quiet", "mt-6")}>{t("again")}</button>
      </div>
    );
  }

  const top = state && !state.res.ok
    ? state.res.error === "RATE_LIMITED" ? t("errors.rate") : state.res.error === "VALIDATION" ? t("errors.check") : t("errors.generic")
    : null;

  return (
    <form key={state?.n ?? 0} ref={formRef} action={act} noValidate className="grid gap-6 rounded-3xl border border-line bg-paper p-6 md:p-8">
      {top && <p role="alert" className="rounded-xl bg-warn px-4 py-3 text-warn-ink">{top}</p>}
      <input type="hidden" name="locale" value={locale} />
      {/* Honeypot: people never see it, bots fill it in. */}
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="p-fax">Fax</label>
        <input id="p-fax" name="fax" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Text name="fullName" label={t("fullName")} auto="name" value={v.fullName} error={message("fullName")} />
        <Text name="company" label={t("company")} auto="organization" value={v.company} error={message("company")} />
        <Text name="email" label={t("email")} type="email" auto="email" value={v.email} error={message("email")} />
        <Text name="website" label={t("website")} type="url" optional={t("optional")} auto="url" value={v.website} error={message("website")} />
      </div>

      <fieldset aria-invalid={"kind" in errors || undefined}>
        <legend className="font-medium">{t("kind")}</legend>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {KINDS.map((k) => (
            <label key={k} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 transition-colors hover:bg-ground has-[:checked]:border-primary has-[:checked]:bg-sky/40">
              <input type="radio" name="kind" value={k} defaultChecked={v.kind === k} className="size-4 accent-[var(--primary)]" />
              {t(`kinds.${k}`)}
            </label>
          ))}
        </div>
        {message("kind") && <p className="mt-1.5 text-sm text-warn-ink">{message("kind")}</p>}
      </fieldset>

      <fieldset>
        <legend className="font-medium">{t("clinics")}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {COUNTS.map((c) => (
            <label key={c} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 transition-colors hover:bg-ground has-[:checked]:border-primary has-[:checked]:bg-sky/40">
              <input type="radio" name="clinics" value={c} defaultChecked={v.clinics === c} className="size-4 accent-[var(--primary)]" />
              <span className="tabular-nums">{t(`clinicCounts.${c}`)}</span>
            </label>
          ))}
        </div>
        {message("clinics") && <p className="mt-1.5 text-sm text-warn-ink">{message("clinics")}</p>}
      </fieldset>

      <div>
        <label htmlFor="p-message" className="font-medium">
          {t("message")} <span className="font-normal text-muted">({t("optional")})</span>
        </label>
        <textarea id="p-message" name="message" rows={4} maxLength={1000} defaultValue={v.message ?? ""} aria-describedby="p-message-hint" className={cn(field, "border-line resize-y")} />
        <p id="p-message-hint" className="mt-1.5 text-sm text-muted">{t("messageHint")}</p>
      </div>

      <div>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="consent" defaultChecked={v.consent === "on"} aria-invalid={"consent" in errors || undefined} className="mt-1 size-4 shrink-0 accent-[var(--primary)]" />
          <span className="leading-relaxed">
            {t("consent")} <Link href="/legal#privacy" className="text-primary underline underline-offset-4">{t("privacy")}</Link>.
          </span>
        </label>
        {message("consent") && <p className="mt-1.5 text-sm text-warn-ink">{message("consent")}</p>}
      </div>

      <button type="submit" disabled={pending} className={cta("primary", "w-full px-7 sm:w-fit")}>
        {pending ? t("sending") : t("submit")}
      </button>
    </form>
  );
}

/** Labelled text input with its error line; shared by the partner and contact forms. */
export function Text({ name, label, type = "text", optional, auto, value, error, hint }: { name: string; label: string; type?: string; optional?: string; auto?: string; value?: string; error: string | null; hint?: string }) {
  const ltr = type === "email" || type === "url";
  return (
    <div>
      <label htmlFor={`p-${name}`} className="font-medium">
        {label} {optional && <span className="font-normal text-muted">({optional})</span>}
      </label>
      <input
        id={`p-${name}`}
        name={name}
        type={type}
        autoComplete={auto}
        defaultValue={value ?? ""}
        dir={ltr ? "ltr" : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `p-${name}-err` : hint ? `p-${name}-hint` : undefined}
        className={cn(field, error ? "border-warn-ink" : "border-line", ltr && "rtl:text-end")}
      />
      {error ? <p id={`p-${name}-err`} className="mt-1.5 text-sm text-warn-ink">{error}</p> : hint && <p id={`p-${name}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}
