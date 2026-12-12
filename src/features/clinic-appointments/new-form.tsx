"use client";

import { UserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { findPatientsAction } from "@/app/app/[clinic]/actions";
import { SlotPicker, type SlotTexts } from "./slot-picker";
import { branchClock } from "./query";

type Option = { id: string; name: string };
type Hit = { id: string; fullName: string; email: string | null; phone: string | null };
export type NewFormTexts = SlotTexts & {
  where: string; branch: string; service: string; doctor: string; anyDoctor: string; when: string; patient: string; find: string; findHint: string;
  noMatch: string; picked: string; change: string; newPatient: string; name: string; email: string; phone: string; channel: string;
  channels: { staff: string; phone: string; desk: string }; note: string; hold: string; soon: string; book: string;
};

const panel = "rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6";
const label = "grid min-w-0 gap-1 text-sm text-muted";
const input = cn(field, "text-base");

function PatientPicker({ slug, texts, picked, onPick }: { slug: string; texts: NewFormTexts; picked: Hit | null; onPick: (h: Hit | null) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const text = q.trim();
  useEffect(() => {
    setHits(null);
    if (text.length < 2) return;
    let live = true;
    const id = window.setTimeout(() => findPatientsAction(slug, text).then((l) => live && setHits(l), () => live && setHits([])), 250);
    return () => { live = false; window.clearTimeout(id); };
  }, [slug, text]);

  if (picked) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-sky px-4 py-3">
        <input type="hidden" name="patientId" value={picked.id} />
        <span className="flex items-center gap-3"><UserRound aria-hidden className="size-5" /><span>{texts.picked.replace("{name}", picked.fullName)}<span dir="ltr" className="block text-sm text-muted">{picked.phone ?? picked.email ?? ""}</span></span></span>
        <button type="button" onClick={() => onPick(null)} className={button("quiet", "min-h-10 rounded-full px-4 text-sm")}>{texts.change}</button>
      </div>
    );
  }
  return (
    <div className="grid gap-2">
      <label className={label}>{texts.find}<input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" maxLength={80} className={input} /></label>
      <p className="text-sm text-muted">{texts.findHint}</p>
      {hits && hits.length === 0 && <p className="rounded-xl bg-ground px-4 py-3 text-muted">{texts.noMatch}</p>}
      {hits && hits.length > 0 && (
        <ul className="grid gap-1">
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" onClick={() => onPick(h)} className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-2.5 text-start transition-colors hover:bg-sky/60">
                <bdi className="font-medium">{h.fullName}</bdi><span dir="ltr" className="text-sm text-muted">{h.phone ?? h.email ?? ""}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function NewForm({ slug, action, msgs, texts, branches, services, doctors, intlLocale, canFind }: {
  slug: string; action: (prev: ActionState, fd: FormData) => Promise<ActionState>; msgs: FormMessages; texts: NewFormTexts;
  branches: (Option & { timezone: string })[]; services: (Option & { doctorIds: string[] })[]; doctors: Option[];
  intlLocale: string; canFind: boolean;
}) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(services[0]?.id ?? "");
  const [doctorId, setDoctorId] = useState("");
  const [picked, setPicked] = useState<Hit | null>(null);
  // One id per form view: a double submit returns the same appointment (bookByStaff requestId).
  const requestId = useMemo(() => crypto.randomUUID(), []);
  // Slot times and the earliest day follow the selected branch's timezone.
  const clock = branchClock(branches, branchId, new Date());
  const svc = services.find((s) => s.id === serviceId);
  const doctorOptions = doctors.filter((d) => !svc || svc.doctorIds.includes(d.id));

  return (
    <ActionForm action={action} messages={msgs} className="grid gap-4">
      <input type="hidden" name="requestId" value={requestId} />
      <section className={panel}>
        <h2 className="mb-4 text-lg font-semibold">{texts.where}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={label}>{texts.branch}
            <select name="branchId" value={branchId} onChange={(e) => setBranchId(e.target.value)} className={input}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>
          </label>
          <label className={label}>{texts.service}
            <select name="serviceId" value={serviceId} onChange={(e) => { setServiceId(e.target.value); setDoctorId(""); }} className={input}>{services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </label>
          <label className={label}>{texts.doctor}
            <select name="doctorId" value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={input}>
              <option value="">{texts.anyDoctor}</option>
              {doctorOptions.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        </div>
      </section>
      <section className={panel}>
        <h2 className="mb-4 text-lg font-semibold">{texts.when}</h2>
        <SlotPicker key={clock.timezone} endpoint={`/api/app/${slug}/slots`} params={{ branchId, serviceId, doctorId }} timezone={clock.timezone} intlLocale={intlLocale} texts={texts} initialDate={clock.today} min={clock.today} />
        <label className="mt-4 grid max-w-sm gap-1 text-sm text-muted">
          <span className="flex items-center gap-2">{texts.hold}<span className="rounded-full bg-warn px-2 py-0.5 text-xs font-medium text-warn-ink">{texts.soon}</span></span>
          <select disabled className={cn(input, "opacity-60")}><option>—</option></select>
        </label>
      </section>
      <section className={panel}>
        <h2 className="mb-4 text-lg font-semibold">{texts.patient}</h2>
        {canFind && <PatientPicker slug={slug} texts={texts} picked={picked} onPick={setPicked} />}
        {!picked && (
          <div className={cn("grid gap-3", canFind && "mt-4 border-t border-line/50 pt-4")}>
            <p className="font-medium">{texts.newPatient}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className={label}>{texts.name}<input name="fullName" required minLength={2} maxLength={120} className={input} /></label>
              <label className={label}>{texts.email}<input name="email" type="email" maxLength={254} className={input} /></label>
              <label className={label}>{texts.phone}<input name="phone" type="tel" maxLength={40} className={input} /></label>
            </div>
          </div>
        )}
        <fieldset className="mt-4">
          <legend className="mb-2 text-sm text-muted">{texts.channel}</legend>
          <div className="flex flex-wrap gap-2">
            {(["staff", "phone", "desk"] as const).map((s, i) => (
              <label key={s} className="cursor-pointer">
                <input type="radio" name="source" value={s} defaultChecked={i === 0} className="peer sr-only" />
                <span className="inline-flex min-h-11 items-center rounded-full border border-field px-4 transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary hover:bg-sky/60">{texts.channels[s]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="mt-4 grid gap-1 text-sm text-muted">{texts.note}<textarea name="patientNote" maxLength={500} rows={3} className={cn(field, "h-auto py-2 text-base")} /></label>
      </section>
      <div className="flex justify-end">
        <SubmitButton className={button("primary", "min-h-13 rounded-full px-8")}>{texts.book}</SubmitButton>
      </div>
    </ActionForm>
  );
}
