"use client";

import { Coffee, X } from "lucide-react";
import { useState } from "react";
import { useFieldError } from "./wizard-form";

type Day = { open: boolean; start: string; end: string; brk: boolean; bstart: string; bend: string };
type Labels = { hours: string; closed: string; from: string; to: string; break: string; addBreak: string; removeBreak: string; open: string; copy: string };

/** Monday first. weekday numbers are the backend's (0 = Sunday), so the field names stay day{n}_*. */
const ORDER = [1, 2, 3, 4, 5, 6, 0];
const time = "min-h-11 w-[7.5rem] rounded-xl border border-field bg-paper px-3 text-ink tabular-nums outline-none focus:border-primary focus:ring-4 focus:ring-sky";

/**
 * Weekly opening hours, posted as day{n}_open, day{n}_start, day{n}_end, day{n}_bstart, day{n}_bend
 * exactly as parseHoursGrid in the clinic actions reads them.
 */
export function HoursEditor({ days, labels }: { days: Record<number, string>; labels: Labels }) {
  const [week, setWeek] = useState<Record<number, Day>>(() =>
    Object.fromEntries(ORDER.map((d) => [d, { open: d >= 1 && d <= 5, start: "09:00", end: "17:00", brk: false, bstart: "13:00", bend: "14:00" }])),
  );
  const err = useFieldError("rows");
  const set = (d: number, patch: Partial<Day>) => setWeek((w) => ({ ...w, [d]: { ...w[d]!, ...patch } }));
  const copyMonday = () => setWeek((w) => ({ ...w, ...Object.fromEntries([2, 3, 4, 5].map((d) => [d, { ...w[1]! }])) }));

  return (
    <fieldset aria-describedby={err ? "hours-err" : undefined}>
      <legend className="sr-only">{labels.hours}</legend>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <p aria-hidden="true" className="text-lg font-semibold">{labels.hours}</p>
        <button type="button" onClick={copyMonday} className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-medium text-primary underline-offset-4 hover:underline">{labels.copy}</button>
      </div>
      {err && <p id="hours-err" className="mb-3 text-sm text-bad-ink">{err}</p>}
      <ul className="divide-y divide-line rounded-2xl border border-line bg-paper">
        {ORDER.map((d) => {
          const day = week[d]!;
          const name = days[d]!;
          return (
            <li key={d} className="grid gap-3 px-4 py-3 sm:grid-cols-[9.5rem_1fr] sm:items-center">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-medium">
                <input type="checkbox" name={`day${d}_open`} checked={day.open} onChange={(e) => set(d, { open: e.target.checked })} className="switch" aria-label={labels.open.replace("{day}", name)} />
                <span aria-hidden="true">{name}</span>
              </label>
              {day.open ? (
                <div className="grid gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input type="time" name={`day${d}_start`} value={day.start} onChange={(e) => set(d, { start: e.target.value })} required aria-label={`${name} ${labels.from}`} className={time} />
                    <span aria-hidden="true" className="text-muted">–</span>
                    <input type="time" name={`day${d}_end`} value={day.end} onChange={(e) => set(d, { end: e.target.value })} required aria-label={`${name} ${labels.to}`} className={time} />
                    {!day.brk && (
                      <button type="button" onClick={() => set(d, { brk: true })} className="ms-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm text-muted transition-colors hover:text-ink">
                        <Coffee className="size-4" aria-hidden="true" />
                        {labels.addBreak}
                      </button>
                    )}
                  </div>
                  {day.brk && (
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="w-full text-muted sm:w-16">{labels.break}</span>
                      <input type="time" name={`day${d}_bstart`} value={day.bstart} onChange={(e) => set(d, { bstart: e.target.value })} aria-label={`${name} ${labels.break} ${labels.from}`} className={time} />
                      <span aria-hidden="true" className="text-muted">–</span>
                      <input type="time" name={`day${d}_bend`} value={day.bend} onChange={(e) => set(d, { bend: e.target.value })} aria-label={`${name} ${labels.break} ${labels.to}`} className={time} />
                      <button type="button" onClick={() => set(d, { brk: false })} aria-label={`${labels.removeBreak}: ${name}`} className="grid size-11 cursor-pointer place-items-center rounded-lg text-muted transition-colors hover:bg-sky/50 hover:text-ink">
                        <X className="size-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="flex min-h-11 items-center text-muted">{labels.closed}</p>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
