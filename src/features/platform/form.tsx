"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AlertDialog } from "radix-ui";
import { useActionState, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { button, field } from "@/components/ui/button";
import { notify } from "@/components/ui/notices";
import { cn } from "@/lib/utils";
import { platformAction, type PlatformState } from "./actions";
import type { Cmd } from "./contract";

export type Field = {
  name: string;
  label: string;
  type: "text" | "email" | "textarea" | "number" | "select" | "checks" | "switch";
  value: string;
  hint?: string;
  options?: [value: string, label: string][];
  min?: number;
  max?: number;
  ltr?: boolean;
  wide?: boolean;
};

const start: PlatformState = { errors: {}, values: {}, attempt: 0 };

export function PlatformForm({ cmd, hidden = {}, fields, submit, done, reason = false, confirm, look = "primary", allowed = true, columns = false, cancel, onDone, goTo }: {
  cmd: Cmd; hidden?: Record<string, string>; fields: Field[]; submit: string; done: string; reason?: boolean; confirm?: string; look?: "primary" | "danger"; allowed?: boolean; columns?: boolean; cancel?: ReactNode; onDone?: () => void; goTo?: string;
}) {
  const t = useTranslations("platform");
  const router = useRouter();
  const uid = useId();
  const form = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: PlatformState, form: FormData) => {
    const next = await platformAction(prev, form);
    // هنا وليس في effect: نجاح الأمر قد يزيل هذا المكوّن قبل أن يعمل أي effect.
    if (next.done) notify(done);
    return next;
  }, start);
  const seen = useRef(0);

  useEffect(() => {
    if (state.attempt === seen.current) return;
    seen.current = state.attempt;
    if (!state.done) return form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
    onDone?.();
    if (goTo && state.id) router.push(`${goTo}/${state.id}`);
  }, [state, onDone, goTo, router]);

  const kept = state.attempt > 0 && !state.done;
  const all: Field[] = [...fields];
  if (reason) all.push({ name: "reason", label: t("common.reason"), type: "textarea", value: "", hint: t("common.reasonHint"), wide: true });
  if (confirm) all.push({ name: "confirm", label: t("common.confirm", { code: `⁦${confirm}⁩` }), type: "text", value: "", ltr: true, wide: true });

  return (
    <form ref={form} action={action} noValidate className="grid gap-4">
      <input type="hidden" name="cmd" value={cmd} />
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {(state.block || Object.keys(state.errors).length > 0) && (
        <p role="alert" className="rounded-xl bg-bad px-4 py-3 text-bad-ink">{t(state.block ? `block.${state.block}` : "errors.summary")}</p>
      )}
      <div className={cn("grid gap-4", columns && "sm:grid-cols-2")}>
        {all.map((f) => {
          const id = `${uid}${f.name}`;
          const error = state.errors[f.name];
          const value = kept ? (state.values[f.name] ?? "") : f.value;
          const describedBy = [f.hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
          const aria = { id, name: f.name, "aria-invalid": Boolean(error), "aria-describedby": describedBy, disabled: !allowed };
          const key = `${state.attempt}-${f.value}`;
          const notes = (
            <>
              {f.hint && <p id={`${id}-h`} className="text-sm text-muted">{f.hint}</p>}
              {error && <p id={`${id}-e`} className="text-sm text-bad-ink">{t(`errors.${error}`)}</p>}
            </>
          );
          if (f.type === "switch") return (
            <div key={f.name} className={cn("grid gap-1", f.wide && "col-span-full")}>
              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
                {f.label}
                <input key={key} {...aria} type="checkbox" role="switch" defaultChecked={value === "on"} className="switch" />
              </label>
              {notes}
            </div>
          );
          if (f.type === "checks") return (
            <fieldset key={f.name} aria-describedby={describedBy} disabled={!allowed} className={cn("grid gap-1", f.wide && "col-span-full")}>
              <legend className="mb-1">{f.label}</legend>
              <div className="flex flex-wrap gap-x-6">
                {f.options?.map(([v, text], i) => (
                  <label key={v} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5">
                    <input key={key} type="checkbox" name={`${f.name}[]`} value={v} aria-invalid={i === 0 && Boolean(error)} defaultChecked={value.split(",").includes(v)} className="size-5 shrink-0" />
                    {text}
                  </label>
                ))}
              </div>
              {notes}
            </fieldset>
          );
          return (
            <div key={f.name} className={cn("grid content-start gap-1.5", f.wide && "col-span-full")}>
              <label htmlFor={id}>{f.label}</label>
              {f.type === "textarea" ? <textarea key={key} {...aria} defaultValue={value} rows={f.name === "body" ? 6 : 3} dir="auto" className={cn(field, "h-auto resize-y py-2")} />
                : f.type === "select" ? <select key={key} {...aria} defaultValue={value} className={cn(field, "select-arrow")}>{f.options?.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
                : <input key={key} {...aria} type={f.type === "number" ? "text" : f.type} inputMode={f.type === "number" ? "numeric" : undefined} defaultValue={value} dir={f.ltr || f.type !== "text" ? "ltr" : undefined} autoComplete="off" className={field} />}
              {notes}
            </div>
          );
        })}
      </div>
      <div className={cn("grid gap-3 sm:flex", cancel && "sm:justify-end")}>
        {cancel}
        <button disabled={pending || !allowed} className={button(look)}>{pending ? t("common.pending") : submit}</button>
      </div>
      {!allowed && <p className="text-sm text-muted">{t("block.permission")}</p>}
    </form>
  );
}

/** نافذة تأكيد: عواقب الإجراء، ثم السبب، ثم نص التأكيد للخطر منها. */
export function ConfirmAction({ cmd, act, hidden, fields = [], confirm, look = "quiet", allowed, label, name }: {
  cmd: Cmd; act: string; hidden: Record<string, string>; fields?: Field[]; confirm?: string; look?: "quiet" | "danger" | "primary"; allowed: boolean; label?: string; name?: string;
}) {
  const t = useTranslations("platform");
  const [open, setOpen] = useState(false);
  const finished = useRef(false);
  const title = t(`act.${act}.title`);
  return (
    <AlertDialog.Root open={open} onOpenChange={(v) => { finished.current = false; setOpen(v); }}>
      <AlertDialog.Trigger disabled={!allowed} title={allowed ? undefined : t("block.permission")} aria-label={name ? `${label ?? title}: ${name}` : undefined} className={button(look, "px-4")}>{label ?? title}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-[#0E1C2F]/60" />
        <AlertDialog.Content
          onCloseAutoFocus={(e) => {
            // السطر قد يختفي بعد النجاح، فينتقل التركيز إلى المحتوى بدل أن يضيع.
            if (!finished.current) return;
            e.preventDefault();
            document.getElementById("content")?.focus({ preventScroll: true });
          }}
          className="fixed inset-x-4 top-1/2 z-50 mx-auto max-h-[calc(100dvh-2rem)] max-w-lg -translate-y-1/2 overflow-y-auto rounded-2xl bg-paper p-5 sm:p-6"
        >
          <AlertDialog.Title className="text-xl font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 mb-5 text-muted">{name && <bdi className="block font-medium text-ink">{name}</bdi>}{t(`act.${act}.body`)}</AlertDialog.Description>
          <PlatformForm
            cmd={cmd}
            hidden={hidden}
            fields={fields}
            reason
            confirm={confirm}
            look={look === "danger" ? "danger" : "primary"}
            submit={title}
            done={t(`act.${act}.done`)}
            cancel={<AlertDialog.Cancel className={button("quiet")}>{t("common.back")}</AlertDialog.Cancel>}
            onDone={() => { finished.current = true; setOpen(false); }}
          />
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
