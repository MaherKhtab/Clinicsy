"use client";

import { useActionState } from "react";
import type { ActionState } from "@/lib/action";

type L = Record<"start" | "secret" | "openApp" | "code" | "confirm" | "recoveryTitle" | "recoveryHint" | "error", string>;

/** Two-step enrolment: show secret/otpauth link → confirm with a code → show recovery codes once. */
export function MfaSetup({ startAction, confirmAction, labels }: {
  startAction: (prev: ActionState) => Promise<ActionState>;
  confirmAction: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  labels: L;
}) {
  const [started, start, startPending] = useActionState(startAction, null);
  const [confirmed, confirm, confirmPending] = useActionState(confirmAction, null);
  const secret = started?.ok ? String(started.data?.secret ?? "") : "";
  const uri = started?.ok ? String(started.data?.uri ?? "") : "";
  const codes = confirmed?.ok ? (confirmed.data?.recoveryCodes as string[] | undefined) ?? [] : [];

  if (codes.length) {
    return (
      <div className="space-y-2" data-testid="mfa-recovery">
        <h3 className="font-medium">{labels.recoveryTitle}</h3>
        <p className="text-sm text-amber-800">{labels.recoveryHint}</p>
        <ul className="grid grid-cols-2 gap-1 font-mono text-sm" dir="ltr">{codes.map((c) => <li key={c}>{c}</li>)}</ul>
      </div>
    );
  }
  if (!secret) {
    return (
      <form action={start}>
        <button className="btn-primary" disabled={startPending}>{labels.start}</button>
        {started && !started.ok && <p role="alert" className="alert-error mt-2">{labels.error}</p>}
      </form>
    );
  }
  return (
    <div className="space-y-3">
      <label className="block text-sm">{labels.secret}
        <code className="mt-1 block break-all rounded bg-slate-100 p-2 font-mono text-base tracking-wider" dir="ltr" data-testid="mfa-secret">{secret}</code>
      </label>
      <a className="btn-link" href={uri}>{labels.openApp}</a>
      <form action={confirm} className="flex items-end gap-2">
        <label className="block text-sm">{labels.code}
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required className="input mt-1 w-40" dir="ltr" />
        </label>
        <button className="btn-primary" disabled={confirmPending}>{labels.confirm}</button>
      </form>
      {confirmed && !confirmed.ok && <p role="alert" className="alert-error">{labels.error}</p>}
    </div>
  );
}
