"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { button, field } from "@/components/ui/button";
import { locales } from "@/i18n/config";
import { createClinicAction } from "./actions";
import { specialties } from "./contract";

export function CreateForm({ plans }: { plans: { id: string; name: string; price: string }[] }) {
  const t = useTranslations("clinics");
  const [state, action, pending] = useActionState(createClinicAction, { errors: {}, values: {}, attempt: 0 });
  const form = useRef<HTMLFormElement>(null);
  const failed = Object.keys(state.errors).length > 0;

  useEffect(() => {
    if (state.attempt) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state.attempt]);

  const props = (name: string, hint = false) => ({
    id: name,
    name,
    defaultValue: state.values[name] ?? "",
    "aria-required": true,
    "aria-invalid": Boolean(state.errors[name]),
    "aria-describedby": [hint && `${name}-hint`, state.errors[name] && `${name}-error`].filter(Boolean).join(" ") || undefined,
    className: field,
  });
  const row = (name: string, label: string, control: ReactNode, hint?: string) => (
    <div className="grid content-start gap-1.5">
      <label htmlFor={name}>{label}</label>
      {control}
      {hint && <p id={`${name}-hint`} className="text-sm text-muted">{hint}</p>}
      {state.errors[name] && <p id={`${name}-error`} className="text-sm text-bad-ink">{t(`errors.${state.errors[name]}`)}</p>}
    </div>
  );
  // إعادة التركيب بعد كل محاولة تحفظ ما كتبه المستخدم، لأن React يصفّر النموذج.
  const select = (name: string, label: string, options: [string, string][]) =>
    row(name, label, (
      <select key={state.attempt} {...props(name)} className={`${field} select-arrow`}>
        <option value="" disabled>{t("new.choose")}</option>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    ));

  return (
    <form ref={form} action={action} noValidate className="mt-6 max-w-3xl rounded-2xl bg-paper p-5 sm:p-6">
      <p role="alert" className={failed ? "mb-5 rounded-xl bg-bad px-4 py-3 text-bad-ink" : "sr-only"}>
        {failed && (state.errors.form ? t(`state.block.${state.errors.form}`) : t("errors.summary"))}
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {row("name", t("new.name"), <input key={state.attempt} {...props("name")} maxLength={80} autoComplete="off" />)}
        {row("city", t("new.city"), <input key={state.attempt} {...props("city")} maxLength={60} autoComplete="off" />)}
        {row("email", t("new.email"), <input key={state.attempt} {...props("email", true)} type="email" dir="ltr" autoComplete="off" />, t("new.emailHint"))}
        {select("specialty", t("new.specialty"), specialties.map((s) => [s, t(`specialty.${s}`)]))}
        {select("planId", t("new.planId"), plans.map((p) => [p.id, `${p.name} (${p.price})`]))}
        {select("locale", t("new.localeLabel"), locales.map((l) => [l, t(`locale.${l}`)]))}
      </div>
      <div className="mt-7 grid gap-3 sm:flex">
        <button disabled={pending} className={button("primary")}>{t(pending ? "new.pending" : "new.submit")}</button>
        <Link href="/owner/clinics" className={button("quiet")}>{t("new.cancel")}</Link>
      </div>
    </form>
  );
}
