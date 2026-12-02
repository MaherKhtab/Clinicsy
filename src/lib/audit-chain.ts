import { createHash } from "node:crypto";

export type AuditEntry = {
  readonly id: string;
  readonly clinicId: string | null;
  readonly kind: string;
  readonly target: string | null;
  readonly actor: string;
  readonly reason: string | null;
  readonly at: string;
  readonly hash: string;
};

const digest = (e: Omit<AuditEntry, "hash">, previous: string) =>
  createHash("sha256").update(JSON.stringify([previous, e.id, e.clinicId, e.kind, e.target, e.actor, e.reason, e.at])).digest("hex");

/** الإضافة فقط: كل سطر مجمّد ويحمل بصمة تشمل بصمة السطر الذي قبله. */
export function appendAudit(log: AuditEntry[], entry: Omit<AuditEntry, "id" | "hash" | "target"> & { target?: string | null }) {
  const full = { ...entry, target: entry.target ?? null, id: `l${log.length + 1}` };
  log.push(Object.freeze({ ...full, hash: digest(full, log.at(-1)?.hash ?? "") }));
}

/** رقم أول سطر لا تطابق بصمته، أو null إن كان السجل سليماً. */
export function brokenAt(log: readonly AuditEntry[]): number | null {
  let previous = "";
  for (const [i, e] of log.entries()) {
    if (e.hash !== digest(e, previous)) return i + 1;
    previous = e.hash;
  }
  return null;
}
