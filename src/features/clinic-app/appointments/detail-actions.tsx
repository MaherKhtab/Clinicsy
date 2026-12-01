"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { button, field } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { cn } from "@/lib/utils";
import { changeStatus, moveAppointment } from "../actions";
import type { Step } from "../booking";
import type { CancelReason } from "../contract";
import { useNotify } from "../shell";
import { SlotPicker } from "./slot-picker";

type Props = {
  clinicId: string; id: string; version: number; steps: Step[]; hours: { cancelled: number; move: number };
  serviceId: string; doctorId: string; day: string; today: string; max: string; doctors: { id: string; name: string }[];
};
const reasons = ["patient", "clinic", "doctor", "other"] as const;

/** الإلغاء وإعادة الجدولة يُفتحان في مكانهما، فيبقى الموعد ظاهراً أثناء القرار. */
export function DetailActions({ clinicId, id, version, steps, hours, serviceId, doctorId, day, today, max, doctors }: Props) {
  const t = useTranslations("appt");
  const notify = useNotify();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [open, setOpen] = useState<"cancelled" | "move" | null>(null);
  const [error, setError] = useState("");
  const [tries, setTries] = useState(0);
  const [reason, setReason] = useState<Exclude<CancelReason, "expired">>("patient");
  const [note, setNote] = useState("");
  const [move, setMove] = useState({ doctorId, day: day < today ? today : day, time: "" });
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (open) panel.current?.focus();
  }, [open]);

  const run = (done: keyof typeof doneKeys, work: () => Promise<string | null>) =>
    start(async () => {
      const result = await work().catch(() => "network");
      setError(result ?? "");
      if (!result) {
        notify(t(`act.done.${done}`));
        setOpen(null);
        root.current?.focus({ preventScroll: true });
        return;
      }
      setTries((n) => n + 1);
      if (result === "taken") setMove((m) => ({ ...m, time: "" }));
      if (result === "stale") {
        setOpen(null);
        router.refresh();
      }
    });
  const status = (to: "confirmed" | "completed" | "no_show" | "cancelled") =>
    run(to, () => changeStatus({ clinicId, id, version, to, ...(to === "cancelled" && { cancel: { reason, note } }) }));
  const blockText = (s: Step) => s.block && t(`act.block.${s.block}`, { n: hours[s.to as "move"] ?? 0 });

  return (
    <div ref={root} tabIndex={-1} className="outline-none">
      {error && error !== "time" && error !== "taken" && error !== "reason" && <p role="alert" className="mb-4 rounded-2xl bg-bad px-4 py-3 text-bad-ink">{t(`errors.${error}` as "errors.stale")}</p>}
      {steps.length === 0 && <p className="text-muted">{t("detail.noActions")}</p>}
      <ul className="grid gap-2">
        {steps.map((s, i) => (
          <li key={s.to}>
            <button
              type="button"
              disabled={busy || Boolean(s.block)}
              aria-expanded={s.to === "move" || s.to === "cancelled" ? open === s.to : undefined}
              aria-describedby={s.block ? `block-${s.to}` : undefined}
              onClick={() => {
                setError("");
                if (s.to === "move" || s.to === "cancelled") setOpen(open === s.to ? null : s.to);
                else status(s.to);
              }}
              className={button(s.to === "cancelled" ? "danger" : s.to === "confirmed" || (s.to === "completed" && i === 0 && !s.block) ? "primary" : "quiet", "w-full rounded-full")}
            >
              {t(`act.${s.to}`)}
            </button>
            {s.block && <p id={`block-${s.to}`} className="mt-1 text-sm text-muted">{blockText(s)}</p>}

            {open === "cancelled" && s.to === "cancelled" && (
              <div className="mt-3 grid gap-3 rounded-2xl bg-ground p-4">
                <h3 ref={panel} tabIndex={-1} className="sr-only">{t("act.cancelled")}</h3>
                <label className="grid gap-1.5">{t("act.reason")}
                  <select value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className={cn(field, "select-arrow")}>{reasons.map((r) => <option key={r} value={r}>{t(`act.reasons.${r}`)}</option>)}</select>
                </label>
                <label className="grid gap-1.5">{t("act.reasonNote")}
                  <textarea rows={2} maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} aria-invalid={error === "reason"} aria-describedby="reason-hint" className={cn(field, "h-auto resize-y py-2")} />
                </label>
                <p id="reason-hint" className={cn("text-sm", error === "reason" ? "text-bad-ink" : "text-muted")}>{t(error === "reason" ? "errors.reason" : "act.reasonHint")}</p>
                <button type="button" disabled={busy} onClick={() => status("cancelled")} className={button("danger", "rounded-full")}>{t(busy ? "act.pending" : "act.doCancel")}</button>
                <button type="button" disabled={busy} onClick={() => setOpen(null)} className={button("quiet", "rounded-full")}>{t("act.back")}</button>
              </div>
            )}

            {open === "move" && s.to === "move" && (
              <div className="mt-3 grid gap-3 rounded-2xl bg-ground p-4">
                <h3 ref={panel} tabIndex={-1} className="sr-only">{t("act.move")}</h3>
                <label className="grid gap-1.5">{t("form.doctor")}
                  <select value={move.doctorId} onChange={(e) => setMove({ ...move, doctorId: e.target.value, time: "" })} className={cn(field, "select-arrow")}>{doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                </label>
                <label className="grid gap-1.5">{t("form.day")}
                  <DateField name="move-day" value={move.day} empty={t("period.pick")} min={today} max={max} onChange={(d) => setMove({ ...move, day: d, time: "" })} />
                </label>
                <SlotPicker clinicId={clinicId} serviceId={serviceId} doctorId={move.doctorId} day={move.day} exclude={id} value={move.time} refresh={tries} error={error === "time" || error === "taken" ? error : undefined} onChange={(time) => setMove({ ...move, time })} />
                <button type="button" disabled={busy} onClick={() => run("move", () => moveAppointment({ clinicId, id, version, ...move }))} className={button("primary", "rounded-full")}>{t(busy ? "act.pending" : "act.doMove")}</button>
                <button type="button" disabled={busy} onClick={() => setOpen(null)} className={button("quiet", "rounded-full")}>{t("act.back")}</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
const doneKeys = { confirmed: 1, completed: 1, no_show: 1, cancelled: 1, move: 1 };
