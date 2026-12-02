"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action";

export interface FormMessages {
  errors: Record<string, string>;
  success?: string;
}

/**
 * Generic progressive-enhancement form: works without JS (server action), shows pending state,
 * translated errors and per-field validation messages.
 */
export function ActionForm({
  action, children, messages, className, resetOnSuccess, confirm,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode;
  messages: FormMessages;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  const errorText = state && !state.ok
    ? messages.errors[`${state.error}:${state.detail}`] ?? messages.errors[state.detail ?? ""] ?? messages.errors[state.error ?? ""] ?? messages.errors.INTERNAL
    : null;
  return (
    <form
      ref={ref}
      action={formAction}
      className={className ?? "space-y-3"}
      onSubmit={(e) => { if (confirm && !window.confirm(confirm)) e.preventDefault(); }}
    >
      {children}
      {errorText && (
        <p role="alert" className="alert-error">
          {errorText}
          {state?.error === "INTERNAL" && state.detail && <span className="ms-2 font-mono text-xs opacity-70" dir="ltr">#{state.detail.slice(0, 8)}</span>}
        </p>
      )}
      {state?.fieldErrors && (
        <ul className="text-sm text-red-700">
          {Object.entries(state.fieldErrors).map(([k, v]) => <li key={k}><code>{k}</code>: {v}</li>)}
        </ul>
      )}
      {state?.ok && (state.message || messages.success) && <p role="status" className="alert-success">{state.message ?? messages.success}</p>}
    </form>
  );
}

export function SubmitButton({ children, className, pendingLabel }: { children: ReactNode; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={className ?? "btn-primary"}>
      {pending ? pendingLabel ?? "…" : children}
    </button>
  );
}
