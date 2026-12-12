"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { SlotGrid } from "./slot-grid";

type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;
const REASONS = ["patient", "clinic", "doctor", "other"] as const;

/**
 * The workspace's action list: one button per allowed step; cancel and reschedule open in place under their button.
 * Every step runs the real server action (status, cancel, reschedule).
 */
export function DetailActions({ actions, msgs, slots }: {
  actions: { confirm?: Act; complete?: Act; noShow?: Act; cancel?: Act; move?: Act };
  msgs: FormMessages;
  slots: { endpoint: string; branchId: string; serviceId: string; doctorId: string; exclude: string; timezone: string; day: string; today: string; doctors: { id: string; name: string }[] };
}) {
  const t = useTranslations("appt");
  const [open, setOpen] = useState<"cancel" | "move" | null>(null);
  const [move, setMove] = useState({ doctorId: slots.doctorId, day: slots.day < slots.today ? slots.today : slots.day, slot: "" });
  const steps = [
    actions.confirm && { key: "confirmed", act: actions.confirm },
    actions.complete && { key: "completed", act: actions.complete },
    actions.noShow && { key: "no_show", act: actions.noShow },
    actions.move && { key: "move", act: actions.move },
    actions.cancel && { key: "cancelled", act: actions.cancel },
  ].filter(Boolean) as { key: "confirmed" | "completed" | "no_show" | "move" | "cancelled"; act: Act }[];
  if (steps.length === 0) return <p className="text-muted">{t("detail.noActions")}</p>;

  return (
    <ul className="grid gap-2" data-testid="ap-actions">
      {steps.map((s, i) => {
        const look = s.key === "cancelled" ? "danger" : s.key === "confirmed" || (s.key === "completed" && i === 0) ? "primary" : "quiet";
        if (s.key !== "move" && s.key !== "cancelled") {
          return (
            <li key={s.key}>
              <ActionForm action={s.act} messages={msgs} className="contents">
                <SubmitButton pendingLabel={t("act.pending")} className={button(look, "w-full rounded-full")}>{t(`act.${s.key}`)}</SubmitButton>
              </ActionForm>
            </li>
          );
        }
        const which = s.key === "move" ? "move" : "cancel";
        return (
          <li key={s.key}>
            <button type="button" aria-expanded={open === which} onClick={() => setOpen(open === which ? null : which)} className={button(look, "w-full rounded-full")}>{t(`act.${s.key}`)}</button>
            {open === "cancel" && which === "cancel" && (
              <ActionForm action={s.act} messages={msgs} className="mt-3 grid gap-3 rounded-2xl bg-ground p-4">
                <label className="grid gap-1.5">{t("act.reason")}
                  <select name="reason" defaultValue="patient" className={cn(field, "select-arrow")}>{REASONS.map((r) => <option key={r} value={r}>{t(`act.reasons.${r}`)}</option>)}</select>
                </label>
                <label className="grid gap-1.5">{t("act.reasonNote")}
                  <textarea name="note" rows={2} maxLength={200} aria-describedby="reason-hint" className={cn(field, "h-auto resize-y py-2")} />
                </label>
                <p id="reason-hint" className="text-sm text-muted">{t("act.reasonHint")}</p>
                <SubmitButton pendingLabel={t("act.pending")} className={button("danger", "rounded-full")}>{t("act.doCancel")}</SubmitButton>
                <button type="button" onClick={() => setOpen(null)} className={button("quiet", "rounded-full")}>{t("act.back")}</button>
              </ActionForm>
            )}
            {open === "move" && which === "move" && (
              <ActionForm action={s.act} messages={msgs} className="mt-3 grid gap-3 rounded-2xl bg-ground p-4">
                <label className="grid gap-1.5">{t("form.doctor")}
                  <select value={move.doctorId} onChange={(e) => setMove({ ...move, doctorId: e.target.value, slot: "" })} className={cn(field, "select-arrow")}>{slots.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
                </label>
                <label className="grid gap-1.5">{t("form.day")}
                  <DateField name="move-day" value={move.day} empty={t("period.pick")} min={slots.today} onChange={(day) => setMove({ ...move, day, slot: "" })} />
                </label>
                <SlotGrid endpoint={slots.endpoint} branchId={slots.branchId} serviceId={slots.serviceId} doctorId={move.doctorId} day={move.day} today={slots.today}
                  timezone={slots.timezone} exclude={slots.exclude} value={move.slot} onChange={(slot) => setMove({ ...move, slot })} />
                <SubmitButton pendingLabel={t("act.pending")} className={button("primary", "rounded-full")}>{t("act.doMove")}</SubmitButton>
                <button type="button" onClick={() => setOpen(null)} className={button("quiet", "rounded-full")}>{t("act.back")}</button>
              </ActionForm>
            )}
          </li>
        );
      })}
    </ul>
  );
}
