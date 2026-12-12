"use client";

import { useState } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { SlotPicker, type SlotTexts } from "./slot-picker";

type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;
export type DetailTexts = SlotTexts & {
  confirm: string; complete: string; noShow: string; cancel: string; cancelConfirm: string; reason: string; note: string;
  reasons: Record<"patient" | "clinic" | "doctor" | "other", string>; move: string; moveDoctor: string; moveSave: string; back: string; none: string;
};

/** Status buttons, plus cancel and reschedule opened in place so the appointment stays in view while deciding. */
export function DetailActions({ actions, msgs, texts, slots }: {
  actions: { confirm?: Act; complete?: Act; noShow?: Act; cancel?: Act; move?: Act };
  msgs: FormMessages; texts: DetailTexts;
  slots: { endpoint: string; branchId: string; serviceId: string; doctorId: string; exclude: string; timezone: string; intlLocale: string; day: string; today: string; doctors: { id: string; name: string }[] };
}) {
  const [open, setOpen] = useState<"cancel" | "move" | null>(null);
  const [doctorId, setDoctorId] = useState(slots.doctorId);
  const any = actions.confirm || actions.complete || actions.noShow || actions.cancel || actions.move;
  if (!any) return <p className="text-muted">{texts.none}</p>;

  if (open === "cancel" && actions.cancel) {
    return (
      <ActionForm action={actions.cancel} messages={msgs} className="grid gap-3">
        <fieldset>
          <legend className="mb-2 text-sm text-muted">{texts.reason}</legend>
          <div className="grid gap-1.5">
            {(["patient", "clinic", "doctor", "other"] as const).map((r, i) => (
              <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 hover:bg-sky/40">
                <input type="radio" name="reason" value={r} defaultChecked={i === 0} className="size-4 accent-[var(--primary)]" />{texts.reasons[r]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="grid gap-1 text-sm text-muted">{texts.note}<textarea name="note" maxLength={300} rows={2} className={cn(field, "h-auto py-2 text-base")} /></label>
        <div className="flex flex-wrap gap-2">
          <SubmitButton className={button("danger", "rounded-full")}>{texts.cancelConfirm}</SubmitButton>
          <button type="button" onClick={() => setOpen(null)} className={button("quiet", "rounded-full")}>{texts.back}</button>
        </div>
      </ActionForm>
    );
  }

  if (open === "move" && actions.move) {
    return (
      <ActionForm action={actions.move} messages={msgs} className="grid gap-3">
        {slots.doctors.length > 1 && (
          <label className="grid gap-1 text-sm text-muted">{texts.moveDoctor}
            <select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className={cn(field, "text-base")}>
              {slots.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
        )}
        <SlotPicker
          endpoint={slots.endpoint} params={{ branchId: slots.branchId, serviceId: slots.serviceId, doctorId, exclude: slots.exclude }}
          timezone={slots.timezone} intlLocale={slots.intlLocale} texts={texts} initialDate={slots.day < slots.today ? slots.today : slots.day} min={slots.today}
        />
        <div className="flex flex-wrap gap-2">
          <SubmitButton className={button("primary", "rounded-full")}>{texts.moveSave}</SubmitButton>
          <button type="button" onClick={() => setOpen(null)} className={button("quiet", "rounded-full")}>{texts.back}</button>
        </div>
      </ActionForm>
    );
  }

  const status = (act: Act | undefined, text: string, look: "primary" | "quiet") =>
    act && <ActionForm action={act} messages={msgs} className="contents"><SubmitButton className={button(look, "w-full rounded-full")}>{text}</SubmitButton></ActionForm>;
  return (
    <div className="grid gap-2">
      {status(actions.confirm, texts.confirm, "primary")}
      {status(actions.complete, texts.complete, "primary")}
      {status(actions.noShow, texts.noShow, "quiet")}
      {actions.move && <button type="button" onClick={() => setOpen("move")} className={button("quiet", "w-full rounded-full")}>{texts.move}</button>}
      {actions.cancel && <button type="button" onClick={() => setOpen("cancel")} className={button("danger", "w-full rounded-full")}>{texts.cancel}</button>}
    </div>
  );
}
