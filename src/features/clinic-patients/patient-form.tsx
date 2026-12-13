"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { FIELD, missingOf } from "./query";

export const panel = "rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";
const LANGS = ["ar", "de", "en"] as const;


export type PatientValues = {
  fullName: string; phone: string; email: string; dateOfBirth: string;
  preferredLocale: (typeof LANGS)[number]; consentMarketing: boolean; adminNote: string;
};

/**
 * Add or edit a patient: administrative fields only (privacy by design, no medical fields), posted to
 * createPatientAction / updatePatientAction. `layout="page"` adds the live summary card of the new-patient page.
 */
export function PatientForm({ action, msgs, initial, today, layout, cancelHref, onCancel }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>; msgs: FormMessages; initial: PatientValues; today: string;
  layout: "page" | "panel"; cancelHref?: string; onCancel?: () => void;
}) {
  const t = useTranslations("pt");
  const list = new Intl.ListFormat(useLocale(), { type: "conjunction" });
  const [v, setV] = useState(initial);
  const set = (change: Partial<PatientValues>) => setV((prev) => ({ ...prev, ...change }));
  const gaps = missingOf({ phone: v.phone.trim(), email: v.email.trim(), dateOfBirth: v.dateOfBirth });
  const page = layout === "page";
  const row = (id: string, label: string, control: ReactNode, hint?: string, optional = false) => (
    <div className="grid min-w-0 content-start gap-1.5">
      <label htmlFor={id}>{label}{optional && <span className="ms-1.5 text-sm text-muted">({t("f.optional")})</span>}</label>
      {control}
      {hint && <p id={`${id}-hint`} className="text-sm text-muted">{hint}</p>}
    </div>
  );
  const save = <SubmitButton className={button("primary", "rounded-full")}>{page ? t("new.save") : t("p.save")}</SubmitButton>;
  const cancel = cancelHref
    ? <Link href={cancelHref} className={button("quiet", "rounded-full")}>{t("new.cancel")}</Link>
    : <button type="button" onClick={onCancel} className={button("quiet", "rounded-full")}>{t("p.close")}</button>;

  const fields = (
    <>
      <section aria-labelledby="pf-identity" className={page ? panel : undefined}>
        <h2 id="pf-identity" className={cn("mb-4 font-semibold", page ? "text-lg" : "sr-only")}>{t("new.identity")}</h2>
        <div className="grid gap-4 @min-[32rem]:grid-cols-2">
          {row("fullName", t("f.name"), <input id="fullName" name="fullName" required minLength={2} maxLength={120} autoComplete="off" value={v.fullName} onChange={(e) => set({ fullName: e.target.value })} className={field} />)}
          {row("phone", t("f.phone"), <input id="phone" name="phone" type="tel" dir="ltr" maxLength={40} autoComplete="off" value={v.phone} onChange={(e) => set({ phone: e.target.value })} className={cn(field, "rtl:text-end")} />, undefined, true)}
          {row("email", t("f.email"), <input id="email" name="email" type="email" dir="ltr" maxLength={254} autoComplete="off" aria-describedby="email-hint" value={v.email} onChange={(e) => set({ email: e.target.value })} className={cn(field, "rtl:text-end")} />, t("f.emailHint"), true)}
          {row("dateOfBirth", t("f.dob"), <input id="dateOfBirth" name="dateOfBirth" type="date" max={today} min="1900-01-01" value={v.dateOfBirth} onChange={(e) => set({ dateOfBirth: e.target.value })} className={field} />, undefined, true)}
        </div>
      </section>

      <section aria-labelledby="pf-prefs" className={page ? panel : "mt-5"}>
        <h2 id="pf-prefs" className={cn("mb-4 font-semibold", page ? "text-lg" : "text-base")}>{t("new.prefs")}</h2>
        <fieldset>
          <legend className="mb-1.5">{t("f.lang")}</legend>
          <div className="flex flex-wrap gap-2">
            {LANGS.map((l) => (
              <label key={l} className={cn("inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-primary", v.preferredLocale === l ? "border-primary bg-primary font-medium text-on-primary" : "border-field hover:bg-sky/60")}>
                <input type="radio" name="preferredLocale" value={l} checked={v.preferredLocale === l} onChange={() => set({ preferredLocale: l })} className="sr-only" />
                <span lang={l}>{t(`f.langs.${l}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="consentMarketing" checked={v.consentMarketing} onChange={(e) => set({ consentMarketing: e.target.checked })} className="size-5 accent-[var(--primary)]" />
          {t("f.marketing")}
        </label>
      </section>

      <section aria-labelledby="pf-note" className={page ? panel : "mt-5"}>
        <h2 id="pf-note" className={cn("mb-4 font-semibold", page ? "text-lg" : "text-base")}><label htmlFor="adminNote">{t("new.note")}</label></h2>
        <textarea id="adminNote" name="adminNote" rows={3} maxLength={500} aria-describedby="adminNote-hint" value={v.adminNote} onChange={(e) => set({ adminNote: e.target.value })} className={cn(field, "h-auto resize-y py-2")} />
        <p id="adminNote-hint" className="mt-1.5 flex justify-between gap-4 text-sm text-muted"><span>{t("f.noteHint")}</span><span className="tabular-nums" aria-hidden>{v.adminNote.length}/500</span></p>
      </section>
    </>
  );

  if (!page) {
    return (
      <ActionForm action={action} messages={msgs} className="@container grid">
        {fields}
        <div className="mt-5 flex flex-wrap gap-2">{save}{cancel}</div>
      </ActionForm>
    );
  }

  const summary: [string, string | undefined][] = [
    [t("f.name"), v.fullName.trim() || undefined],
    [t("f.phone"), v.phone.trim() || undefined],
    [t("f.email"), v.email.trim() || undefined],
    [t("f.dob"), v.dateOfBirth || undefined],
    [t("f.lang"), t(`f.langs.${v.preferredLocale}`)],
    [t("p.marketing"), v.consentMarketing ? t("new.yes") : t("new.no")],
  ];
  return (
    <ActionForm action={action} messages={msgs} className="mt-6 grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="@container grid min-w-0 gap-4">{fields}</div>
      <aside aria-labelledby="pf-summary" className={cn(panel, "@min-[60rem]:sticky @min-[60rem]:top-4")}>
        <h2 id="pf-summary" className="mb-4 text-lg font-semibold">{t("new.summary")}</h2>
        <dl className="grid gap-2.5">
          {summary.map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-muted">{label}</dt>
              <dd className={cn("min-w-0 truncate text-end", value ? "font-medium" : "text-muted")}><bdi>{value ?? "–"}</bdi></dd>
            </div>
          ))}
        </dl>
        <p role="status" className={cn("mt-4 rounded-2xl px-4 py-2.5 text-sm", gaps.length ? "bg-warn text-warn-ink" : "bg-good text-good-ink")}>
          {gaps.length ? t("new.gaps", { list: list.format(gaps.map((g) => t(FIELD[g]))) }) : t("new.complete")}
        </p>
        <p className="mt-3 text-sm text-muted">{t("new.privacy")}</p>
        <div className="mt-5 grid gap-2">{save}{cancel}</div>
      </aside>
    </ActionForm>
  );
}
