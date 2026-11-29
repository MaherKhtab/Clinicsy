"use client";

import { useEffect, useState } from "react";

export interface SlotPickerLabels { loading: string; empty: string; error: string; date: string; slots: string }

/**
 * Fetches available slots for the given parameters and renders them as radio buttons named `slot`
 * (value `${isoStart}|${doctorId}`), so it can live inside any normal <form>.
 */
export function SlotPicker({
  endpoint, params, timezone, intlLocale, labels, initialDate, name = "slot",
}: {
  endpoint: string;
  params: Record<string, string | undefined>;
  timezone: string;
  intlLocale: string;
  labels: SlotPickerLabels;
  initialDate: string;
  name?: string;
}) {
  const [date, setDate] = useState(initialDate);
  const [state, setState] = useState<{ status: "idle" | "loading" | "ok" | "error"; slots: { start: string; doctorId: string | null }[] }>({ status: "idle", slots: [] });
  const key = JSON.stringify({ ...params, date });

  useEffect(() => {
    if (!params.branchId || !params.serviceId || !date) return;
    const ctrl = new AbortController();
    setState({ status: "loading", slots: [] });
    const qs = new URLSearchParams(Object.entries({ ...params, date }).filter(([, v]) => v) as [string, string][]);
    fetch(`${endpoint}?${qs}`, { signal: ctrl.signal, credentials: "same-origin" })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { slots: { start: string; doctorId: string | null }[] }) => setState({ status: "ok", slots: d.slots }))
      .catch((e) => { if ((e as Error).name !== "AbortError") setState({ status: "error", slots: [] }); });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, endpoint]);

  const fmt = new Intl.DateTimeFormat(intlLocale, { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  return (
    <div className="space-y-2">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">{labels.date}</span>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input max-w-xs" name="date" />
      </label>
      <p className="text-sm font-medium text-slate-700">{labels.slots}</p>
      {state.status === "loading" && <p className="text-sm text-slate-500" aria-busy="true">{labels.loading}</p>}
      {state.status === "error" && <p className="alert-error">{labels.error}</p>}
      {state.status === "ok" && state.slots.length === 0 && <p className="text-sm text-slate-600" data-state="empty">{labels.empty}</p>}
      {state.status === "ok" && state.slots.length > 0 && (
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {state.slots.map((s) => (
            <label key={`${s.start}|${s.doctorId}`} className="cursor-pointer">
              <input type="radio" name={name} value={`${s.start}|${s.doctorId ?? ""}`} required className="peer sr-only" />
              <span className="inline-block rounded-md border border-slate-300 px-3 py-1.5 text-sm peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-checked:text-white">
                {fmt.format(new Date(s.start))}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
