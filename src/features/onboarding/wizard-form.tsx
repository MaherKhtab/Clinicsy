"use client";

import { ArrowRight } from "lucide-react";
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";
import { cta } from "@/features/marketing/home/ui";

export type WizardErrors = {
  generic: string;
  check: string;
  /** AppError codes or details (slug_taken, PLAN_LIMIT, …) → text. */
  codes: Record<string, string>;
  /** Field name, or a zod message such as reserved_slug → text; `default` for the rest. */
  field: Record<string, string>;
};

type Ctx = { error: (name: string) => string | null };
const FieldErrors = createContext<Ctx>({ error: () => null });
export const useFieldError = (name: string) => useContext(FieldErrors).error(name);

/**
 * One wizard step. Posts FormData to the unchanged server action (it redirects to the next step on success).
 * Submitted through a transition rather than the form's `action`, so React keeps what was typed when the
 * server says no; each error shows under its own field and the first one takes focus.
 */
export function WizardForm({ action, errors, submit, pending, children }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  errors: WizardErrors;
  submit: string;
  pending: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, dispatch, busy] = useActionState(action, null);
  const bad = state && !state.ok ? state : null;
  const fieldErrors = bad?.fieldErrors ?? {};
  // Fields edited since the last answer: their error is stale and goes away while the owner fixes it.
  const [edited, setEdited] = useState<{ for: unknown; names: Set<string> }>({ for: null, names: new Set() });
  const touched = edited.for === state ? edited.names : new Set<string>();
  const onInput = (e: React.FormEvent<HTMLFormElement>) => {
    const name = (e.target as HTMLInputElement).name?.replace(/^day\d+_.*/, "rows");
    if (bad && name && !touched.has(name)) setEdited({ for: state, names: new Set(touched).add(name) });
  };

  const error = (name: string) => {
    if (touched.has(name)) return null;
    if (bad?.detail === `${name}_taken`) return errors.codes[bad.detail] ?? errors.field.default!;
    const key = Object.keys(fieldErrors).find((k) => k === name || k.startsWith(`${name}.`));
    if (!key) return null;
    return errors.field[fieldErrors[key] ?? ""] ?? errors.field[name] ?? errors.field.default!;
  };

  const top = bad
    ? errors.codes[bad.detail ?? ""] ?? (bad.error === "VALIDATION" ? errors.check : errors.codes[bad.error ?? ""] ?? errors.generic)
    : null;

  useEffect(() => {
    if (!bad) return;
    const first = ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (first ?? ref.current?.querySelector<HTMLElement>('[role="alert"]'))?.focus();
  }, [bad]);

  return (
    <FieldErrors.Provider value={{ error }}>
      <form
        ref={ref}
        noValidate
        onInput={onInput}
        onChange={onInput}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => dispatch(fd));
        }}
        className="grid gap-8"
      >
        {top && <p role="alert" tabIndex={-1} className="rounded-xl bg-bad px-4 py-3 text-bad-ink outline-none">{top}</p>}
        {children}
        <div className="flex flex-col-reverse items-stretch gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-end">
          <button type="submit" disabled={busy} aria-busy={busy} className={cta("primary", "min-h-12 px-7 sm:min-w-44")}>
            {busy ? pending : submit}
            {!busy && <ArrowRight className="size-4.5 rtl:-scale-x-100" aria-hidden="true" />}
          </button>
        </div>
      </form>
    </FieldErrors.Provider>
  );
}

export const inputClass = "block min-h-12 w-full min-w-0 rounded-xl border bg-paper px-4 text-base text-ink outline-none transition-shadow placeholder:text-muted/70 focus:border-primary focus:ring-4 focus:ring-sky";

type TextProps = {
  name: string;
  label: string;
  hint?: ReactNode;
  optional?: string;
  type?: "text" | "number" | "tel";
  ltr?: boolean;
  suffix?: string;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name" | "type" | "className">;

/** Label above, hint or error below, linked by aria-describedby. */
export function TextField({ name, label, hint, optional, type = "text", ltr, suffix, className, ...rest }: TextProps) {
  const err = useFieldError(name);
  const id = `w-${name}`;
  const note = err ?? hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-medium">
        {label} {optional && <span className="font-normal text-muted">({optional})</span>}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={type}
          dir={ltr ? "ltr" : undefined}
          aria-invalid={err ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cn(inputClass, err ? "border-bad-ink" : "border-field", ltr && "rtl:text-end", suffix && "pe-16")}
          {...rest}
        />
        {suffix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-muted">{suffix}</span>}
      </div>
      {note && <p id={`${id}-note`} className={cn("mt-1.5 text-sm", err ? "text-bad-ink" : "text-muted")}>{note}</p>}
    </div>
  );
}

export function SelectField({ name, label, options, defaultValue, className }: { name: string; label: string; options: [string, string][]; defaultValue?: string; className?: string }) {
  const err = useFieldError(name);
  const id = `w-${name}`;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block font-medium">{label}</label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue}
        aria-invalid={err ? true : undefined}
        aria-describedby={err ? `${id}-note` : undefined}
        className={cn(inputClass, "select-arrow cursor-pointer", err ? "border-bad-ink" : "border-field")}
      >
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
      {err && <p id={`${id}-note`} className="mt-1.5 text-sm text-bad-ink">{err}</p>}
    </div>
  );
}

/** A titled group of fields inside a step. */
export function Group({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn("grid gap-5", className)}>
      {title && <legend className="mb-1 text-lg font-semibold">{title}</legend>}
      {children}
    </fieldset>
  );
}
