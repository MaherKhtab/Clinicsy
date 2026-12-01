"use client";

import { useTranslations } from "next-intl";
import { AlertDialog } from "radix-ui";
import { useActionState, useEffect, useRef, useState } from "react";
import { button, field } from "@/components/ui/button";
import { clinicAction, type FormState } from "./actions";
import type { ActionKind } from "./contract";

const empty: FormState = { errors: {}, values: {}, attempt: 0 };

function ConfirmForm({ kind, clinicId, code, onDone }: { kind: ActionKind; clinicId: string; code: string; onDone: () => void }) {
  const t = useTranslations("clinics");
  const [state, action, pending] = useActionState(clinicAction, empty);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.done) onDone();
    else if (state.attempt) form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state, onDone]);

  const error = (name: string) => state.errors[name] && <p id={`${kind}-${name}-error`} className="text-sm text-bad-ink">{t(`errors.${state.errors[name]}`)}</p>;
  const aria = (name: string, hint = "") => ({
    id: `${kind}-${name}`,
    name,
    defaultValue: state.values[name] ?? "",
    "aria-required": true,
    "aria-invalid": Boolean(state.errors[name]),
    "aria-describedby": [hint, state.errors[name] && `${kind}-${name}-error`].filter(Boolean).join(" ") || undefined,
  });
  return (
    <form ref={form} action={action} noValidate className="mt-5 grid gap-4">
      <input type="hidden" name="clinicId" value={clinicId} />
      <input type="hidden" name="kind" value={kind} />
      {state.errors.form && <p role="alert" className="rounded-xl bg-bad px-4 py-3 text-bad-ink">{t(`state.block.${state.errors.form}`)}</p>}
      <div className="grid gap-1.5">
        <label htmlFor={`${kind}-reason`}>{t("state.reasonLabel")}</label>
        <textarea key={state.attempt} {...aria("reason", `${kind}-hint`)} rows={3} maxLength={500} className={`${field} h-auto resize-y py-2`} />
        <p id={`${kind}-hint`} className="text-sm text-muted">{t("state.reasonHint")}</p>
        {error("reason")}
      </div>
      <div className="grid gap-1.5">
        <label htmlFor={`${kind}-confirm`}>{t("state.confirmLabel", { code: `⁦${code}⁩` })}</label>
        <input key={state.attempt} {...aria("confirm")} dir="ltr" autoComplete="off" spellCheck={false} className={field} />
        {error("confirm")}
      </div>
      <div className="mt-2 grid gap-3 sm:flex sm:justify-end">
        <AlertDialog.Cancel disabled={pending} className={button("quiet")}>{t("state.back")}</AlertDialog.Cancel>
        <button disabled={pending} className={button(kind === "reactivate" ? "primary" : "danger")}>{pending ? t("state.pending") : t(`state.${kind}.button`)}</button>
      </div>
    </form>
  );
}

/** الحالة محفوظة هنا وليس داخل الزر، حتى تبقى رسالة النجاح بعد تغيّر الإجراءات المتاحة. */
export function ActionList({ clinicId, code, items }: { clinicId: string; code: string; items: { kind: ActionKind; block: string | null }[] }) {
  const t = useTranslations("clinics.state");
  const [open, setOpen] = useState<ActionKind | null>(null);
  const [done, setDone] = useState<ActionKind | null>(null);
  const message = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (done) message.current?.focus();
  }, [done]);

  return (
    <>
      <p ref={message} role="status" tabIndex={-1} className={done ? "mb-4 rounded-xl bg-good px-4 py-3 text-good-ink outline-none" : "sr-only"}>
        {done && t("done", { v: t(`${done}.title`) })}
      </p>
      <ul>
        {items.map(({ kind, block }) => (
          <li key={kind} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-line/50 py-5 first:border-0 first:pt-0 last:pb-0">
            <div className="max-w-[60ch] flex-1 basis-72">
              <h3 className="font-medium">{t(`${kind}.title`)}</h3>
              <p className="mt-0.5 text-muted">{t(`${kind}.body`)}</p>
              {block && <p id={`${kind}-block`} className="mt-1.5 text-sm">{t(`block.${block}`)}</p>}
            </div>
            <AlertDialog.Root open={open === kind} onOpenChange={(next) => { setOpen(next ? kind : null); if (next) setDone(null); }}>
              <AlertDialog.Trigger disabled={Boolean(block)} aria-describedby={block ? `${kind}-block` : undefined} className={button(kind === "reactivate" ? "primary" : "danger", "w-full sm:w-auto sm:min-w-44")}>
                {t(`${kind}.button`)}
              </AlertDialog.Trigger>
              <AlertDialog.Portal>
                <AlertDialog.Overlay className="fixed inset-0 z-40 bg-[#0E1C2F]/60" />
                <AlertDialog.Content
                  onCloseAutoFocus={(e) => { if (done) e.preventDefault(); }}
                  className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-lg -translate-y-1/2 overflow-y-auto rounded-2xl bg-paper p-5 sm:p-6"
                >
                  <AlertDialog.Title className="text-xl font-semibold">{t(`${kind}.title`)}</AlertDialog.Title>
                  <AlertDialog.Description className="mt-2 text-muted">{t(`${kind}.body`)}</AlertDialog.Description>
                  <ConfirmForm kind={kind} clinicId={clinicId} code={code} onDone={() => { setDone(kind); setOpen(null); }} />
                </AlertDialog.Content>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </li>
        ))}
      </ul>
    </>
  );
}
