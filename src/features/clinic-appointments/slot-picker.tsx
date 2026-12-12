"use client";

import { useEffect, useState } from "react";
import { field } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { futureSlots } from "./query";

export type SlotTexts = { date: string; slots: string; loading: string; empty: string; error: string };
type Slot = { start: string; doctorId: string | null };

/**
 * Care-styled slot picker. Radios are named `name` (default "slot") with value "<ISO start>|<doctor id>",
 * the format the booking and reschedule actions read.
 */
export function SlotPicker({ endpoint, params, timezone, intlLocale, texts, initialDate, min, name = "slot" }: {
  endpoint: string; params: Record<string, string | undefined>; timezone: string; intlLocale: string;
  texts: SlotTexts; initialDate: string; min?: string; name?: string;
}) {
  const [date, setDate] = useState(initialDate);
  const [state, setState] = useState<{ status: "idle" | "loading" | "ok" | "error"; slots: Slot[] }>({ status: "idle", slots: [] });
  const key = JSON.stringify({ ...params, date });

  useEffect(() => {
    if (!params.branchId || !params.serviceId || !date) return;
    const ctrl = new AbortController();
    setState({ status: "loading", slots: [] });
    const qs = new URLSearchParams(Object.entries({ ...params, date }).filter(([, v]) => v) as [string, string][]);
    fetch(`${endpoint}?${qs}`, { signal: ctrl.signal, credentials: "same-origin" })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      // "Any doctor": one button per start time, booked with the first free doctor.
      .then((d: { slots: Slot[] }) => setState({ status: "ok", slots: futureSlots(params.doctorId ? d.slots : d.slots.filter((s, i, all) => all.findIndex((x) => x.start === s.start) === i), new Date()) }))
      .catch((e) => { if ((e as Error).name !== "AbortError") setState({ status: "error", slots: [] }); });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, endpoint]);

  const fmt = new Intl.DateTimeFormat(intlLocale, { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  return (
    <div className="grid gap-3">
      <label className="grid max-w-xs gap-1 text-sm text-muted">
        {texts.date}
        <input type="date" value={date} min={min} onChange={(e) => setDate(e.target.value)} className={cn(field, "text-base")} name="date" />
      </label>
      <fieldset>
        <legend className="mb-2 text-sm text-muted">{texts.slots}</legend>
        {state.status === "loading" && <p aria-busy="true" className="text-muted">{texts.loading}</p>}
        {state.status === "error" && <p role="alert" className="rounded-xl bg-bad px-4 py-3 text-bad-ink">{texts.error}</p>}
        {state.status === "ok" && state.slots.length === 0 && <p data-state="empty" className="rounded-xl bg-ground px-4 py-3 text-muted">{texts.empty}</p>}
        {state.status === "ok" && state.slots.length > 0 && (
          <div role="radiogroup" className="flex flex-wrap gap-2">
            {state.slots.map((s) => (
              <label key={`${s.start}|${s.doctorId}`} className="cursor-pointer">
                <input type="radio" name={name} value={`${s.start}|${s.doctorId ?? ""}`} required className="peer sr-only" />
                <span dir="ltr" className="inline-flex min-h-11 items-center rounded-full border border-field px-4 tabular-nums transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-primary hover:bg-sky/60">
                  {fmt.format(new Date(s.start))}
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
    </div>
  );
}
