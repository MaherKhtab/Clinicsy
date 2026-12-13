"use client";

import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { PatientForm, type PatientValues } from "./patient-form";

/**
 * The file's details card: read view, or the edit form opened in place (as the appointment panels do).
 * The page keys it by the patient's updatedAt, so a successful save shows the new values in the read view.
 */
export function FactsEditor({ children, action, msgs, initial, today }: {
  children: ReactNode; action?: (prev: ActionState, fd: FormData) => Promise<ActionState>; msgs: FormMessages; initial: PatientValues; today: string;
}) {
  const t = useTranslations("pt.p");
  const [open, setOpen] = useState(false);
  if (open && action) return <PatientForm layout="panel" action={action} msgs={msgs} initial={initial} today={today} onCancel={() => setOpen(false)} />;
  return (
    <>
      {children}
      {action && (
        <button type="button" onClick={() => setOpen(true)} className={button("quiet", "mt-5 rounded-full")}>
          <Pencil aria-hidden className="size-4" strokeWidth={1.75} />{t("edit")}
        </button>
      )}
    </>
  );
}

/** GDPR erasure behind a confirmation (erasePatientAction redirects to the list). */
export function EraseButton({ action, msgs, label, confirm }: { action: (prev: ActionState) => Promise<ActionState>; msgs: FormMessages; label: string; confirm: string }) {
  return (
    <ActionForm action={action} messages={msgs} confirm={confirm} className="mt-3">
      <SubmitButton className={button("danger", "w-full rounded-full")}>{label}</SubmitButton>
    </ActionForm>
  );
}
