"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { button, field } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { cn } from "@/lib/utils";
import { createAppointment, findPatients, type FormState, type PatientHit } from "../actions";
import { holds, sources } from "../contract";
import { clock, dayFormat, minutesOf } from "../time";
import { SlotPicker } from "./slot-picker";

export type FormData_ = {
  clinicId: string; today: string; max: string; notify: boolean; requestId: string;
  branches: { id: string; name: string }[];
  doctors: { id: string; name: string; branchId: string }[];
  services: { id: string; name: string; duration: number; doctorIds: string[] }[];
  initial: { branchId: string; doctorId: string; serviceId: string; day: string };
};
const none: FormState = { errors: {}, attempt: 0 };
const select = cn(field, "select-arrow disabled:opacity-60");
const panel = "rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";

function PatientPicker({ clinicId, picked, invalid, onPick }: { clinicId: string; picked: PatientHit | null; invalid: boolean; onPick: (p: PatientHit | null) => void }) {
  const t = useTranslations("appt.form");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PatientHit[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const refocus = useRef(false);
  const text = q.trim();

  useEffect(() => {
    setHits(null);
    if (text.length < 2) return;
    let live = true;
    const id = window.setTimeout(() => findPatients(clinicId, text).then((list) => live && setHits(list), () => live && setHits([])), 250);
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [clinicId, text]);
  useEffect(() => {
    if (!picked && refocus.current) input.current?.focus();
    refocus.current = true;
  }, [picked]);

  if (picked)
    return (
      <div className="flex items-center gap-4 rounded-2xl bg-sky px-4 py-3">
        <UserRound aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
        <span className="min-w-0 flex-1"><bdi className="block font-medium">{picked.name}</bdi><span className="text-sm">{t("phoneEnd", { n: `⁨${picked.end}⁩` })}</span></span>
        <button type="button" onClick={() => onPick(null)} className="min-h-11 cursor-pointer px-2 underline underline-offset-4">{t("change")}</button>
      </div>
    );
  return (
    <div className="grid gap-1.5">
      <label htmlFor="find">{t("find")}</label>
      <input ref={input} id="find" type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} maxLength={60} autoComplete="off" aria-invalid={invalid} aria-describedby={invalid ? "find-status patientId-error" : "find-status"} className={cn(field, "[&::-webkit-search-cancel-button]:hidden")} />
      <p id="find-status" role="status" className="text-sm text-muted">{text.length < 2 ? t("findHint") : hits === null ? t("searching") : hits.length === 0 ? t("noPatient") : ""}</p>
      {hits && hits.length > 0 && (
        <ul className="grid gap-1 rounded-2xl border border-line p-1.5">
          {hits.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p)} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-1.5 text-start hover:bg-sky/60 active:bg-sky">
                <bdi>{p.name}</bdi><span className="text-sm text-muted">{t("phoneEnd", { n: `⁨${p.end}⁩` })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Choice({ name, value, options, onChange, legend, hint, quiet }: { quiet?: boolean; name: string; value: string; options: [string, string][]; onChange: (v: string) => void; legend: string; hint?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className={quiet ? "sr-only" : "mb-1.5"}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, text]) => (
          <label key={v} className={cn("relative flex min-h-11 cursor-pointer items-center rounded-full border px-5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary", v === value ? "border-primary bg-primary font-medium text-on-primary" : "border-field hover:bg-sky/60")}>
            <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} className="absolute inset-0 cursor-pointer opacity-0" />
            {text}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 max-w-[65ch] text-sm text-muted">{hint}</p>}
    </fieldset>
  );
}

export function NewForm({ clinicId, today, max, notify, requestId, branches, doctors, services, initial }: FormData_) {
  const t = useTranslations("appt");
  const sourceName = useTranslations("app.source");
  const f = dayFormat(useLocale());
  const [state, action, saving] = useActionState(createAppointment, none);
  const [v, setV] = useState({ ...initial, time: "", source: "phone", hold: "0", note: "", patient: "", phone: "" });
  const [mode, setMode] = useState("existing");
  const [picked, setPicked] = useState<PatientHit | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const set = (change: Partial<typeof v>) => setV((prev) => ({ ...prev, ...change }));
  const service = services.find((s) => s.id === v.serviceId);
  const inBranch = (id: string) => doctors.some((d) => d.id === id && d.branchId === v.branchId);
  const offered = services.filter((s) => s.doctorIds.some(inBranch));
  const able = doctors.filter((d) => d.branchId === v.branchId && (!service || service.doctorIds.includes(d.id)));
  const err = (name: string) => state.errors[name];

  useEffect(() => {
    if (!state.attempt) return;
    if (state.errors.time === "taken") set({ time: "" });
    (form.current?.querySelector<HTMLElement>("[aria-invalid=true],[role=alert]") ?? null)?.focus();
  }, [state]);

  const aria = (name: string) => ({ id: name, name, "aria-required": true, "aria-invalid": Boolean(err(name)), "aria-describedby": err(name) ? `${name}-error` : undefined });
  const error = (name: string) => err(name) && <p id={`${name}-error`} className="text-sm text-bad-ink">{t(`errors.${err(name)}` as "errors.time")}</p>;
  const row = (name: string, label: string, control: ReactNode) => <div className="grid min-w-0 content-start gap-1.5"><label htmlFor={name}>{label}</label>{control}{error(name)}</div>;
  const options = (list: { id: string; name: string }[]) => [<option key="" value="">{t("form.pick")}</option>, ...list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)];

  const summary: [string, string | undefined][] = [
    [t("form.service"), service && t("form.duration", { name: service.name, n: service.duration })],
    [t("form.doctor"), doctors.find((d) => d.id === v.doctorId)?.name],
    [t("form.branch"), branches.find((b) => b.id === v.branchId)?.name],
    [t("form.day"), v.day && f.long(v.day)],
    [t("form.time"), v.time && service ? `${v.time} ${t("form.until", { time: clock(minutesOf(v.time) + service.duration) })}` : undefined],
    [t("patient"), mode === "existing" ? picked?.name : v.patient.trim() || undefined],
    [t("form.source"), sourceName(v.source as "phone")],
    [t("form.save"), v.hold === "0" ? t("form.confirmed") : t(`form.hold${v.hold}` as "form.hold30")],
  ];

  return (
    <form ref={form} action={action} noValidate className="mt-6 grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_20rem]">
      <input type="hidden" name="clinicId" value={clinicId} />
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="mode" value={mode} />
      <div className="grid min-w-0 gap-4">
        {(err("form") || err("requestId")) && <p role="alert" tabIndex={-1} className="rounded-2xl bg-bad px-5 py-3 text-bad-ink">{t(err("form") ? "errors.permission" : "errors.requestId")}</p>}
        <section aria-labelledby="where" className={panel}>
          <h2 id="where" className="mb-4 text-lg font-semibold">{t("form.where")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {row("branchId", t("form.branch"), <select {...aria("branchId")} value={v.branchId} onChange={(e) => set({ branchId: e.target.value, serviceId: "", doctorId: "", time: "" })} className={select}>{options(branches)}</select>)}
            {row("serviceId", t("form.service"), <select {...aria("serviceId")} value={v.serviceId} disabled={!v.branchId} onChange={(e) => set({ serviceId: e.target.value, time: "", doctorId: services.find((s) => s.id === e.target.value)?.doctorIds.includes(v.doctorId) ? v.doctorId : "" })} className={select}>{options(offered.map((s) => ({ id: s.id, name: t("form.duration", { name: s.name, n: s.duration }) })))}</select>)}
            {row("doctorId", t("form.doctor"), <select {...aria("doctorId")} value={v.doctorId} disabled={!v.branchId} onChange={(e) => set({ doctorId: e.target.value, time: "" })} className={select}>{options(able)}</select>)}
            {row("day", t("form.day"), <DateField id="day" name="day" value={v.day} empty={t("period.pick")} min={today} max={max} onChange={(day) => set({ day, time: "" })} />)}
          </div>
          <div className="mt-4"><SlotPicker clinicId={clinicId} doctorId={v.doctorId} serviceId={v.serviceId} day={v.day} value={v.time} refresh={state.attempt} error={err("time")} onChange={(time) => set({ time })} /></div>
        </section>

        <section aria-labelledby="who" className={panel}>
          <h2 id="who" className="mb-4 text-lg font-semibold">{t("form.who")}</h2>
          <div className="grid gap-4">
            <Choice quiet name="patientMode" legend={t("patient")} value={mode} onChange={setMode} options={[["existing", t("form.existing")], ["fresh", t("form.fresh")]]} />
            {mode === "existing" ? (
              <div>
                <input type="hidden" name="patientId" value={picked?.id ?? ""} />
                <PatientPicker clinicId={clinicId} picked={picked} invalid={Boolean(err("patientId")) && !picked} onPick={setPicked} />
                {!picked && error("patientId")}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {row("patient", t("form.name"), <input {...aria("patient")} value={v.patient} onChange={(e) => set({ patient: e.target.value })} maxLength={80} autoComplete="off" className={field} />)}
                {row("phone", t("form.phone"), <input {...aria("phone")} type="tel" dir="ltr" value={v.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={20} autoComplete="off" className={cn(field, "rtl:text-end")} />)}
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="extra" className={panel}>
          <h2 id="extra" className="mb-4 text-lg font-semibold">{t("form.extra")}</h2>
          <div className="grid gap-5">
            <Choice name="source" legend={t("form.source")} value={v.source} onChange={(source) => set({ source })} options={sources.map((s) => [s, sourceName(s)])} />
            <Choice name="hold" legend={t("form.save")} hint={t("form.holdHint")} value={v.hold} onChange={(hold) => set({ hold })} options={holds.map((h) => [String(h), h ? t(`form.hold${h}`) : t("form.confirmed")])} />
            <div className="grid gap-1.5">
              <label htmlFor="note">{t("form.note")}</label>
              <textarea id="note" name="note" rows={3} maxLength={500} value={v.note} onChange={(e) => set({ note: e.target.value })} aria-describedby="note-hint" className={cn(field, "h-auto resize-y py-2")} />
              <p id="note-hint" className="text-sm text-muted">{t("form.noteHint")}</p>
            </div>
          </div>
        </section>
      </div>

      <aside aria-labelledby="summary" className={cn(panel, "@min-[60rem]:sticky @min-[60rem]:top-4")}>
        <h2 id="summary" className="mb-4 text-lg font-semibold">{t("form.summary")}</h2>
        <dl className="grid gap-2.5">
          {summary.map(([label, value]) => <div key={label} className="flex items-baseline justify-between gap-4"><dt className="shrink-0 text-muted">{label}</dt><dd className={cn("min-w-0 text-end", value ? "font-medium" : "text-muted")}><bdi>{value ?? "–"}</bdi></dd></div>)}
        </dl>
        <p className="mt-4 text-sm text-muted">{t(v.hold !== "0" ? "form.notifyHold" : notify ? "form.notifyOn" : "form.notifyOff")}</p>
        <div className="mt-5 grid gap-2">
          <button disabled={saving} className={button("primary", "rounded-full")}>{t(saving ? "form.saving" : "form.submit")}</button>
          <Link href="/workspace/appointments" className={button("quiet", "rounded-full")}>{t("form.cancel")}</Link>
        </div>
      </aside>
    </form>
  );
}
