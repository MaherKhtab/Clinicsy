"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { cta } from "@/features/marketing/home/ui";

export type AuthField = {
  /** The FormData key the server action reads: never rename without the action. */
  name: string;
  label: string;
  type?: "text" | "email" | "password";
  auto?: string;
  hint?: string;
  /** Shown under the field when the server rejects it. */
  error: string;
  minLength?: number;
  maxLength?: number;
  numeric?: boolean;
  autoFocus?: boolean;
};

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  fields: AuthField[];
  /** Hidden inputs the action needs (next, locale, token). */
  hidden?: Record<string, string>;
  submit: string;
  pending: string;
  /** Error codes (detail or error) → text, plus `generic` and `check`. */
  errors: Record<string, string>;
  /** Shown in place of the form once the action succeeds without redirecting. */
  done?: { title: string; text: string; link?: { href: string; label: string } };
  footer?: React.ReactNode;
};

type State = { res: NonNullable<ActionState>; values: Record<string, string>; n: number } | null;

const input = "mt-2 block min-h-12 w-full rounded-xl border bg-paper px-4 py-3 text-base text-ink outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-sky";

/**
 * The sign-in, sign-up and reset forms. Posts to the existing server actions unchanged
 * (same field names, same redirects); shows the error under its own field and keeps what was typed,
 * except passwords.
 */
export function AuthForm({ action, fields, hidden, submit, pending: pendingLabel, errors, done, footer }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, act, pending] = useActionState<State, FormData>(async (prev, fd) => {
    const res = (await action(null, fd)) ?? { ok: false };
    const values: Record<string, string> = {};
    for (const f of fields) if (f.type !== "password") values[f.name] = String(fd.get(f.name) ?? "");
    return { res, values, n: (prev?.n ?? 0) + 1 };
  }, null);

  const bad = state && !state.res.ok ? state.res : null;
  const fieldErrors = bad?.fieldErrors ?? {};
  const top = bad
    ? errors[bad.detail ?? ""] ?? (bad.error === "VALIDATION" ? errors.check : errors[bad.error ?? ""] ?? errors.generic)
    : null;

  useEffect(() => {
    if (!bad) return;
    const names = new Set(Object.keys(fieldErrors));
    const first = fields.find((f) => names.has(f.name));
    ref.current?.querySelector<HTMLInputElement>(`[name="${first?.name ?? fields[0]?.name}"]`)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  if (state?.res.ok && done) {
    return (
      <div role="status" className="rounded-3xl border border-line bg-paper p-8">
        <CheckCircle2 className="size-10 text-primary" aria-hidden="true" />
        <h2 className="mt-4 text-2xl font-semibold">{done.title}</h2>
        <p className="mt-2 leading-relaxed text-muted">{done.text}</p>
        {done.link && <Link href={done.link.href} className={cta("quiet", "mt-6")}>{done.link.label}</Link>}
      </div>
    );
  }

  return (
    <form key={state?.n ?? 0} ref={ref} action={act} noValidate className="grid gap-5">
      {top && <p role="alert" className="rounded-xl bg-bad px-4 py-3 text-bad-ink">{top}</p>}
      {Object.entries(hidden ?? {}).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {fields.map((f) => {
        const id = `a-${f.name}`;
        const err = f.name in fieldErrors ? f.error : null;
        const note = err ?? f.hint;
        const ltr = f.type === "email" || f.type === "password" || f.numeric;
        return (
          <div key={f.name}>
            <label htmlFor={id} className="font-medium">{f.label}</label>
            <input
              id={id}
              name={f.name}
              type={f.type ?? "text"}
              autoComplete={f.auto}
              required
              minLength={f.minLength}
              maxLength={f.maxLength}
              inputMode={f.numeric ? "numeric" : undefined}
              autoFocus={f.autoFocus}
              defaultValue={state?.values[f.name] ?? ""}
              dir={ltr ? "ltr" : undefined}
              aria-invalid={err ? true : undefined}
              aria-describedby={note ? `${id}-note` : undefined}
              className={cn(input, err ? "border-bad-ink" : "border-field", ltr && "rtl:text-end")}
            />
            {note && <p id={`${id}-note`} className={cn("mt-1.5 text-sm", err ? "text-bad-ink" : "text-muted")}>{note}</p>}
          </div>
        );
      })}
      <button type="submit" disabled={pending} aria-busy={pending} className={cta("primary", "mt-1 min-h-12 w-full")}>
        {pending ? pendingLabel : submit}
      </button>
      {footer}
    </form>
  );
}
