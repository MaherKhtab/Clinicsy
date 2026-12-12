"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { futureSlots, groupSlots } from "./query";

type Slot = { start: string; doctorId: string | null };
type Props = {
  endpoint: string; branchId: string; serviceId: string; doctorId: string; day: string; today: string; timezone: string;
  exclude?: string; value: string; name?: string; onChange: (value: string, label: string) => void;
};

/**
 * Free times in the workspace look (before / after noon, round pills), from the real staff slots endpoint.
 * The radio value is "<ISO start>|<doctor id>", the format the booking and reschedule actions read.
 */
export function SlotGrid({ endpoint, branchId, serviceId, doctorId, day, today, timezone, exclude, value, name = "slot", onChange }: Props) {
  const t = useTranslations("appt");
  const [data, setData] = useState<Slot[] | "loading" | "failed">("loading");
  const [again, setAgain] = useState(0);
  const ready = Boolean(branchId && serviceId && doctorId && day);

  useEffect(() => {
    if (!ready || day < today) return;
    const ctrl = new AbortController();
    setData("loading");
    const qs = new URLSearchParams({ branchId, serviceId, doctorId, date: day, ...(exclude ? { exclude } : {}) });
    fetch(`${endpoint}?${qs}`, { signal: ctrl.signal, credentials: "same-origin" })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { slots: Slot[] }) => setData(futureSlots(d.slots, new Date())))
      .catch((e) => { if ((e as Error).name !== "AbortError") setData("failed"); });
    return () => ctrl.abort();
  }, [ready, endpoint, branchId, serviceId, doctorId, day, today, exclude, again]);

  const slots = ready && Array.isArray(data) ? data : [];
  const groups = groupSlots(slots, timezone);
  const message = !ready ? t("slots.wait") : day < today ? t("slots.past") : data === "loading" ? t("slots.loading") : data === "failed" ? t("slots.failed") : slots.length === 0 ? t("slots.full") : "";
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5">{t("slots.label")}</legend>
      <div role="status" className={message ? "rounded-xl bg-ground px-4 py-3 text-muted" : "sr-only"}>
        {message}
        {ready && data === "failed" && <button type="button" onClick={() => setAgain(again + 1)} className="ms-3 min-h-11 cursor-pointer text-primary underline underline-offset-4">{t("slots.retry")}</button>}
      </div>
      {(["morning", "afternoon"] as const).map((g) => groups[g].length > 0 && (
        <div key={g} className="mt-3">
          <p className="mb-1.5 text-sm text-muted">{t(`slots.${g}`)}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2">
            {groups[g].map((s) => (
              <label key={s.value} className={cn("relative grid h-11 cursor-pointer place-items-center rounded-full border tabular-nums transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary", s.value === value ? "border-primary bg-primary font-medium text-on-primary" : "border-field hover:bg-sky/60 active:bg-sky")}>
                <input type="radio" name={name} value={s.value} checked={s.value === value} onChange={() => onChange(s.value, s.label)} required className="absolute inset-0 cursor-pointer opacity-0" />
                {s.label}
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
