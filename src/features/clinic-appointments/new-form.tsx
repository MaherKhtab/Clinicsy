"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { findPatientsAction } from "@/app/app/[clinic]/actions";
import { clock, dayFormat, minutesOf } from "@/features/clinic-app/time";
import { branchClock, phoneEnd } from "./query";
import { SlotGrid } from "./slot-grid";

type Option = { id: string; name: string };
type Hit = { id: string; fullName: string; email: string | null; phone: string | null };

const select = cn(field, "select-arrow disabled:opacity-60");
const panel = "rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";

function PatientPicker({ slug, picked, onPick }: { slug: string; picked: Hit | null; onPick: (p: Hit | null) => void }) {
  const t = useTranslations("appt.form");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const refocus = useRef(false);
  const text = q.trim();
  useEffect(() => {
    setHits(null);
    if (text.length < 2) return;
    let live = true;
    const id = window.setTimeout(() => findPatientsAction(slug, text).then((l) => live && setHits(l), () => live && setHits([])), 250);
    return () => { live = false; window.clearTimeout(id); };
  }, [slug, text]);
  useEffect(() => {
    if (!picked && refocus.current) input.current?.focus();
    refocus.current = true;
  }, [picked]);
  const end = (h: Hit) => (h.phone ? t("phoneEnd", { n: `⁨${phoneEnd(h.phone)}⁩` }) : "");

  if (picked) {
    return (
      <div className="flex items-center gap-4 rounded-2xl bg-sky px-4 py-3">
        <input type="hidden" name="patientId" value={picked.id} />
        <UserRound aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
        <span className="min-w-0 flex-1"><bdi className="block font-medium">{picked.fullName}</bdi><span className="text-sm">{end(picked)}</span></span>
        <button type="button" onClick={() => onPick(null)} className="min-h-11 cursor-pointer px-2 underline underline-offset-4">{t("change")}</button>
      </div>
    );
  }
  return (
    <div className="grid gap-1.5">
      <label htmlFor="find">{t("find")}</label>
      <input ref={input} id="find" type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} maxLength={60} autoComplete="off" className={cn(field, "[&::-webkit-search-cancel-button]:hidden")} />
      <p role="status" className="text-sm text-muted">{text.length < 2 ? t("findHint") : hits === null ? t("searching") : hits.length === 0 ? t("noPatient") : ""}</p>
      {hits && hits.length > 0 && (
        <ul className="grid gap-1 rounded-2xl border border-line p-1.5">
          {hits.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => onPick(p)} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-1.5 text-start hover:bg-sky/60 active:bg-sky">
                <bdi>{p.fullName}</bdi><span className="text-sm text-muted">{end(p)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Round choice pills as in the workspace; an option without a backend yet is shown disabled with "coming soon". */
function Choice({ name, value, options, onChange, legend, hint, quiet, soon }: {
  name: string; value: string; options: [string, string, boolean?][]; onChange: (v: string) => void; legend: string; hint?: string; quiet?: boolean; soon: string;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={quiet ? "sr-only" : "mb-1.5"}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([v, text, off]) => (
          <label key={v} title={off ? soon : undefined} className={cn("relative flex min-h-11 items-center gap-2 rounded-full border px-5 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary",
            off ? "cursor-not-allowed border-field text-muted opacity-60" : v === value ? "cursor-pointer border-primary bg-primary font-medium text-on-primary" : "cursor-pointer border-field hover:bg-sky/60")}>
            <input type="radio" name={name} value={v} checked={v === value} disabled={off} onChange={() => onChange(v)} className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-not-allowed" />
            {text}
            {off && <span className="size-2 rounded-full bg-amber-400"><span className="sr-only">{soon}</span></span>}
          </label>
        ))}
      </div>
      {hint && <p className="mt-1.5 max-w-[65ch] text-sm text-muted">{hint}</p>}
    </fieldset>
  );
}

/**
 * New appointment in the workspace layout (three cards and a sticky summary), booked through the real
 * staffBookAction. Without a backend yet: the website source and the temporary holds (shown disabled).
 */
export function NewForm({ slug, base, action, msgs, branches, services, doctors, initial, canFind, soon }: {
  slug: string; base: string; action: (prev: ActionState, fd: FormData) => Promise<ActionState>; msgs: FormMessages;
  branches: (Option & { timezone: string })[]; services: (Option & { duration: number; doctorIds: string[] })[]; doctors: Option[];
  initial: { branchId: string; doctorId: string; day: string; patient?: Hit | null }; canFind: boolean; soon: string;
}) {
  const t = useTranslations("appt");
  const sourceName = useTranslations("app.source");
  const f = dayFormat(useLocale());
  const { patient: initialPatient = null, ...start } = initial;
  const [v, setV] = useState({ ...start, serviceId: "", slot: "", time: "", source: "phone", patient: "", phone: "", note: "" });
  const [mode, setMode] = useState(canFind ? "existing" : "fresh");
  const [picked, setPicked] = useState<Hit | null>(canFind ? initialPatient : null);
  // One id per form view: a double submit returns the same appointment (bookByStaff requestId).
  const requestId = useMemo(() => crypto.randomUUID(), []);
  const set = (change: Partial<typeof v>) => setV((prev) => ({ ...prev, ...change }));
  const clockOf = branchClock(branches, v.branchId, new Date());
  const service = services.find((s) => s.id === v.serviceId);
  const offered = services.filter((s) => s.doctorIds.length > 0);
  const able = doctors.filter((d) => !service || service.doctorIds.includes(d.id));
  const options = (list: Option[]) => [<option key="" value="">{t("form.pick")}</option>, ...list.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)];
  const row = (id: string, label: string, control: ReactNode) => <div className="grid min-w-0 content-start gap-1.5"><label htmlFor={id}>{label}</label>{control}</div>;

  const summary: [string, string | undefined][] = [
    [t("form.service"), service && t("form.duration", { name: service.name, n: service.duration })],
    [t("form.doctor"), doctors.find((d) => d.id === v.doctorId)?.name],
    [t("form.branch"), branches.find((b) => b.id === v.branchId)?.name],
    [t("form.day"), v.day ? f.long(v.day) : undefined],
    [t("form.time"), v.time && service ? `${v.time} ${t("form.until", { time: clock(minutesOf(v.time) + service.duration) })}` : undefined],
    [t("patient"), mode === "existing" ? picked?.fullName : v.patient.trim() || undefined],
    [t("form.source"), sourceName(v.source as "phone")],
    [t("form.save"), t("form.confirmed")],
  ];

  return (
    <ActionForm action={action} messages={msgs} className="mt-6 grid items-start gap-4 @min-[60rem]:grid-cols-[minmax(0,1fr)_20rem]">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="source" value={v.source} />
      <div className="grid min-w-0 gap-4">
        <section aria-labelledby="where" className={panel}>
          <h2 id="where" className="mb-4 text-lg font-semibold">{t("form.where")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {row("branchId", t("form.branch"), <select id="branchId" name="branchId" required value={v.branchId} onChange={(e) => set({ branchId: e.target.value, slot: "", time: "" })} className={select}>{options(branches)}</select>)}
            {row("serviceId", t("form.service"), <select id="serviceId" name="serviceId" required value={v.serviceId} disabled={!v.branchId} onChange={(e) => set({ serviceId: e.target.value, slot: "", time: "", doctorId: services.find((s) => s.id === e.target.value)?.doctorIds.includes(v.doctorId) ? v.doctorId : "" })} className={select}>{options(offered.map((s) => ({ id: s.id, name: t("form.duration", { name: s.name, n: s.duration }) })))}</select>)}
            {row("doctorId", t("form.doctor"), <select id="doctorId" required value={v.doctorId} disabled={!v.branchId} onChange={(e) => set({ doctorId: e.target.value, slot: "", time: "" })} className={select}>{options(able)}</select>)}
            {row("day", t("form.day"), <DateField id="day" name="day" value={v.day} empty={t("period.pick")} min={clockOf.today} onChange={(day) => set({ day, slot: "", time: "" })} />)}
          </div>
          <div className="mt-4">
            <SlotGrid endpoint={`/api/app/${slug}/slots`} branchId={v.branchId} serviceId={v.serviceId} doctorId={v.doctorId} day={v.day} today={clockOf.today} timezone={clockOf.timezone}
              value={v.slot} onChange={(slot, time) => set({ slot, time })} />
          </div>
        </section>

        <section aria-labelledby="who" className={panel}>
          <h2 id="who" className="mb-4 text-lg font-semibold">{t("form.who")}</h2>
          <div className="grid gap-4">
            {canFind && <Choice quiet soon={soon} name="patientMode" legend={t("patient")} value={mode} onChange={setMode} options={[["existing", t("form.existing")], ["fresh", t("form.fresh")]]} />}
            {mode === "existing" ? <PatientPicker slug={slug} picked={picked} onPick={setPicked} /> : (
              <div className="grid gap-4 sm:grid-cols-2">
                {row("fullName", t("form.name"), <input id="fullName" name="fullName" required minLength={2} maxLength={120} value={v.patient} onChange={(e) => set({ patient: e.target.value })} autoComplete="off" className={field} />)}
                {row("phone", t("form.phone"), <input id="phone" name="phone" type="tel" dir="ltr" maxLength={40} value={v.phone} onChange={(e) => set({ phone: e.target.value })} autoComplete="off" className={cn(field, "rtl:text-end")} />)}
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="extra" className={panel}>
          <h2 id="extra" className="mb-4 text-lg font-semibold">{t("form.extra")}</h2>
          <div className="grid gap-5">
            <Choice soon={soon} name="sourceChoice" legend={t("form.source")} value={v.source} onChange={(source) => set({ source })}
              options={[["website", sourceName("website"), true], ["phone", sourceName("phone")], ["desk", sourceName("desk")]]} />
            <Choice soon={soon} name="hold" legend={t("form.save")} hint={t("form.holdHint")} value="0" onChange={() => {}}
              options={[["0", t("form.confirmed")], ["30", t("form.hold30"), true], ["120", t("form.hold120"), true], ["1440", t("form.hold1440"), true]]} />
            <div className="grid gap-1.5">
              <label htmlFor="note">{t("form.note")}</label>
              <textarea id="note" name="patientNote" rows={3} maxLength={500} value={v.note} onChange={(e) => set({ note: e.target.value })} aria-describedby="note-hint" className={cn(field, "h-auto resize-y py-2")} />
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
        <p className="mt-4 text-sm text-muted">{t("form.notifyOn")}</p>
        <div className="mt-5 grid gap-2">
          <SubmitButton pendingLabel={t("form.saving")} className={button("primary", "rounded-full")}>{t("form.submit")}</SubmitButton>
          <Link href={`${base}/appointments`} className={button("quiet", "rounded-full")}>{t("form.cancel")}</Link>
        </div>
      </aside>
    </ActionForm>
  );
}
