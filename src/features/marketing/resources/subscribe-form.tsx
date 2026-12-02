"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useRef } from "react";
import { subscribeAction } from "@/app/(marketing)/resources/blog/actions";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { cta } from "../home/ui";
import { field } from "../partners/apply-form";

type State = { res: NonNullable<ActionState>; values: Record<string, string>; n: number } | null;

/** Blog subscribe form → subscribeAction → newsletter_subscribers (pending) + confirmation email. */
export function SubscribeForm() {
  const t = useTranslations("resources.blog.subscribe");
  const locale = useLocale();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, act, pending] = useActionState<State, FormData>(async (prev, fd) => {
    const res = (await subscribeAction(null, fd)) ?? { ok: false };
    const values: Record<string, string> = {};
    for (const [k, v] of fd.entries()) if (typeof v === "string") values[k] = v;
    return { res, values, n: (prev?.n ?? 0) + 1 };
  }, null);
  const errors = state && !state.res.ok ? (state.res.fieldErrors ?? {}) : {};
  const v = state?.values ?? {};

  useEffect(() => {
    if (!state || state.res.ok) return;
    const bad = new Set(Object.keys(state.res.fieldErrors ?? {}));
    [...(formRef.current?.querySelectorAll<HTMLElement>("[name]") ?? [])].find((el) => bad.has(el.getAttribute("name") ?? ""))?.focus();
  }, [state]);

  if (state?.res.ok) {
    return (
      <div role="status" className="rounded-3xl border border-line bg-paper p-8">
        <MailCheck className="size-10 text-primary" aria-hidden="true" />
        <h3 className="mt-4 text-2xl font-semibold">{t("doneTitle")}</h3>
        <p className="mt-2 leading-relaxed text-muted">{t("doneText")}</p>
      </div>
    );
  }
  const top = state && !state.res.ok && !Object.keys(errors).length ? (state.res.error === "RATE_LIMITED" ? t("errors.rate") : t("errors.generic")) : null;

  return (
    <form key={state?.n ?? 0} ref={formRef} action={act} noValidate className="grid gap-5 rounded-3xl border border-line bg-paper p-6 md:p-8">
      {top && <p role="alert" className="rounded-xl bg-warn px-4 py-3 text-warn-ink">{top}</p>}
      <input type="hidden" name="locale" value={locale} />
      <div aria-hidden="true" className="absolute -start-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="s-fax">Fax</label>
        <input id="s-fax" name="fax" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <div>
        <label htmlFor="s-email" className="font-medium">{t("email")}</label>
        <input
          id="s-email" name="email" type="email" autoComplete="email" dir="ltr" defaultValue={v.email ?? ""}
          aria-invalid={"email" in errors || undefined} aria-describedby={"email" in errors ? "s-email-err" : undefined}
          className={cn(field, "rtl:text-end", "email" in errors ? "border-warn-ink" : "border-line")}
        />
        {"email" in errors && <p id="s-email-err" className="mt-1.5 text-sm text-warn-ink">{t("errors.email")}</p>}
      </div>
      <div>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="consent" defaultChecked={v.consent === "on"} aria-invalid={"consent" in errors || undefined} className="mt-1 size-4 shrink-0 accent-[var(--primary)]" />
          <span className="leading-relaxed">{t("consent")} <Link href="/legal#privacy" className="text-primary underline underline-offset-4">{t("privacy")}</Link>.</span>
        </label>
        {"consent" in errors && <p className="mt-1.5 text-sm text-warn-ink">{t("errors.consent")}</p>}
      </div>
      <button type="submit" disabled={pending} className={cta("primary", "w-full px-7 sm:w-fit")}>{pending ? t("sending") : t("submit")}</button>
    </form>
  );
}
