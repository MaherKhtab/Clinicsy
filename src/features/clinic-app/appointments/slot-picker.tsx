"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { getSlots } from "../actions";
import type { Availability } from "../booking";

type Props = { clinicId: string; doctorId: string; serviceId: string; day: string; exclude?: string; value: string; refresh: number; error?: string; onChange: (time: string) => void };

/** أوقات من الخادم بعد فحص الدوام والإجازات والفواصل والموارد. */
export function SlotPicker({ clinicId, doctorId, serviceId, day, exclude, value, refresh, error, onChange }: Props) {
  const t = useTranslations("appt");
  const [data, setData] = useState<Availability | "loading" | "failed">("loading");
  const [again, setAgain] = useState(0);
  const ready = Boolean(doctorId && serviceId && day);

  useEffect(() => {
    if (!ready) return;
    let live = true;
    setData("loading");
    getSlots(clinicId, { doctorId, serviceId, day, exclude }).then((d) => live && setData(d), () => live && setData("failed"));
    return () => {
      live = false;
    };
  }, [ready, clinicId, doctorId, serviceId, day, exclude, refresh, again]);

  const slots = ready && typeof data === "object" ? data.slots : [];
  const groups = [["morning", slots.filter((s) => s < "12:00")], ["afternoon", slots.filter((s) => s >= "12:00")]] as const;
  const message = !ready ? t("slots.wait") : data === "loading" ? t("slots.loading") : data === "failed" ? t("slots.failed") : data.reason ? t(`slots.${data.reason}`) : "";
  return (
    <fieldset className="min-w-0" aria-describedby={error ? "slot-error" : undefined}>
      <legend className="mb-1.5">{t("slots.label")}</legend>
      <div role="status" className={message ? "rounded-xl bg-ground px-4 py-3 text-muted" : "sr-only"}>
        {message}
        {ready && data === "failed" && <button type="button" onClick={() => setAgain(again + 1)} className="ms-3 min-h-11 cursor-pointer text-primary underline underline-offset-4">{t("slots.retry")}</button>}
      </div>
      {groups.map(([name, list]) => list.length > 0 && (
        <div key={name} className="mt-3">
          <p className="mb-1.5 text-sm text-muted">{t(`slots.${name}`)}</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-2">
            {list.map((s) => (
              <label key={s} className={cn("relative grid h-11 cursor-pointer place-items-center rounded-full border tabular-nums transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary", s === value ? "border-primary bg-primary font-medium text-on-primary" : "border-field hover:bg-sky/60 active:bg-sky")}>
                <input type="radio" name="time" value={s} checked={s === value} onChange={() => onChange(s)} aria-invalid={Boolean(error)} className="absolute inset-0 cursor-pointer opacity-0" />
                {s}
              </label>
            ))}
          </div>
        </div>
      ))}
      {error && <p id="slot-error" className="mt-1.5 text-sm text-bad-ink">{t(`errors.${error}` as "errors.time")}</p>}
    </fieldset>
  );
}
