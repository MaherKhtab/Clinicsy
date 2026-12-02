"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";
import { contactAction } from "@/app/(marketing)/contact/actions";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { cta } from "../home/ui";
import { Text, field } from "../partners/apply-form";

const TOPICS = ["sales", "support", "billing", "privacy", "other"] as const;
const TEAM_SIZES = ["1", "2-5", "6-15", "16+"] as const;
const CALL_TIMES = ["morning", "midday", "afternoon"] as const;
/** contact: /contact with a topic choice. The others fix the topic: support, integration, consultation. */
export type ContactVariant = "contact" | "support" | "integration" | "consultation";
type Values = Record<string, string>;
type State = { res: NonNullable<ActionState>; values: Values; n: number } | null;

/**
 * Contact form → contactAction → contact_messages (listed in /admin).
 * A signed-in user gets name and email filled in; the server links the message to the account from the session.
 */
export function ContactForm({ defaults, variant = "contact" }: { defaults?: { fullName: string; email: string }; variant?: ContactVariant }) {
  const t = useTranslations("contact.form");
  /** A variant's own wording where it has one, the shared wording otherwise. */
  const vt = (key: string) => (t.has(`variants.${variant}.${key}`) ? t(`variants.${variant}.${key}`) : t(key));
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, act, pending] = useActionState<State, FormData>(async (prev, fd) => {
    const res = (await contactAction(null, fd)) ?? { ok: false };
    const values: Values = {};
    for (const [k, v] of fd.entries()) if (typeof v === "string") values[k] = v;
    return { res, values, n: (prev?.n ?? 0) + 1 };
  }, null);

  const errors = state && !state.res.ok ? (state.res.fieldErrors ?? {}) : {};
  const v: Values = state?.values ?? { fullName: defaults?.fullName ?? "", email: defaults?.email ?? "" };
  const message = (name: string) => {
    if (!(name in errors)) return null;
    if (name === "email" && v.email) return t("errors.email");
    if (name === "message" && v.message) return t("errors.message");
    if (name === "consent") return t("errors.consent");
    if (name === "topic" || name === "teamSize" || name === "callTime") return t("errors.choose");
    return t("errors.required");
  };

  useEffect(() => {
    if (!state || state.res.ok) return;
    // First field with an error in page order, not in the order the server listed them.
    const bad = new Set(Object.keys(state.res.fieldErrors ?? {}));
    [...(formRef.current?.querySelectorAll<HTMLElement>("[name]") ?? [])].find((el) => bad.has(el.getAttribute("name") ?? ""))?.focus();
  }, [state]);

  if (state?.res.ok) {
    return (
      <div role="status" className="rounded-3xl border border-line bg-paper p-8">
        <CheckCircle2 className="size-10 text-primary" aria-hidden="true" />
        <h2 className="mt-4 text-2xl font-semibold">{vt("doneTitle")}</h2>
        <p className="mt-2 text-muted">{vt("doneText")}</p>
        <button type="button" onClick={() => location.reload()} className={cta("quiet", "mt-6")}>{t("again")}</button>
      </div>
    );
  }

  const top = state && !state.res.ok
    ? state.res.error === "RATE_LIMITED" ? t("errors.rate") : state.res.error === "VALIDATION" ? t("errors.check") : t("errors.generic")
    : null;

  return (
    <form key={state?.n ?? 0} ref={formRef} action={act} noValidate aria-labelledby="contact-form-title" className="grid gap-6 rounded-3xl border border-line bg-paper p-6 md:p-8">
      <h2 id="contact-form-title" className="text-2xl font-semibold">{vt("title")}</h2>
      {top && <p role="alert" className="rounded-xl bg-warn px-4 py-3 text-warn-ink">{top}</p>}
      {defaults && !state && <p className="-mt-3 text-sm text-muted">{t("signedIn")}</p>}
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="c-fax">Fax</label>
        <input id="c-fax" name="fax" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <Text name="fullName" label={t("fullName")} auto="name" value={v.fullName} error={message("fullName")} />
        <Text name="email" label={t("email")} type="email" auto="email" value={v.email} error={message("email")} />
      </div>
      <Text name="clinic" label={t("clinic")} optional={t("optional")} auto="organization" value={v.clinic} error={message("clinic")} />

      {variant === "contact" ? (
        <Choice name="topic" legend={t("topic")} options={TOPICS.map((k) => [k, t(`topics.${k}`)])} value={v.topic} error={message("topic")} />
      ) : (
        <input type="hidden" name="topic" value={variant} />
      )}
      {variant === "integration" && (
        <Text name="software" label={t("software")} value={v.software} error={message("software")} hint={t("softwareHint")} />
      )}
      {variant === "consultation" && (
        <>
          <Choice name="teamSize" legend={t("teamSize")} options={TEAM_SIZES.map((k) => [k, t(`teamSizes.${k}`)])} value={v.teamSize} error={message("teamSize")} cols={4} />
          <Choice name="callTime" legend={t("callTime")} options={CALL_TIMES.map((k) => [k, t(`callTimes.${k}`)])} value={v.callTime} error={message("callTime")} cols={3} hint={t("callTimeHint")} />
        </>
      )}

      <div>
        <label htmlFor="c-message" className="font-medium">{vt("message")}</label>
        <textarea
          id="c-message"
          name="message"
          rows={5}
          maxLength={2000}
          defaultValue={v.message ?? ""}
          aria-invalid={"message" in errors || undefined}
          aria-describedby="c-message-hint"
          className={cn(field, "resize-y", "message" in errors ? "border-warn-ink" : "border-line")}
        />
        <p id="c-message-hint" className={cn("mt-1.5 text-sm", "message" in errors ? "text-warn-ink" : "text-muted")}>{message("message") ?? vt("messageHint")}</p>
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
        {pending ? t("sending") : vt("submit")}
      </button>
    </form>
  );
}

/** A row of radio cards: topic, team size, call time. */
function Choice({ name, legend, options, value, error, cols = 2, hint }: { name: string; legend: string; options: [string, string][]; value?: string; error: string | null; cols?: 2 | 3 | 4; hint?: string }) {
  return (
    <fieldset aria-describedby={hint ? `c-${name}-hint` : undefined}>
      <legend className="font-medium">{legend}</legend>
      {hint && <p id={`c-${name}-hint`} className="mt-1 text-sm text-muted">{hint}</p>}
      <div className={cn("mt-3 grid gap-2", cols === 2 ? "sm:grid-cols-2" : cols === 3 ? "sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-4")}>
        {options.map(([k, label]) => (
          <label key={k} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border border-line px-4 transition-colors hover:bg-ground has-[:checked]:border-primary has-[:checked]:bg-sky/40">
            <input type="radio" name={name} value={k} defaultChecked={value === k} className="size-4 accent-[var(--primary)]" />
            {label}
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-sm text-warn-ink">{error}</p>}
    </fieldset>
  );
}
