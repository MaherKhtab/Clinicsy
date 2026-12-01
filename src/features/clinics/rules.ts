import { createSchema, type ActionKind, type Actor, type State } from "./contract";
import { planLimits } from "@/features/billing/limits";
import { appendAudit } from "@/lib/audit-chain";
import type { z } from "zod";

export type Block = "permission" | "notFound" | "already" | "notSuspended" | "cancelFirst" | "closeFirst" | "accountClosed";

/** سبب منع الإجراء، أو null إن كان مسموحاً. تستخدمه الواجهة للشرح والسيرفر للرفض. */
export function blockedBy(state: State, clinicId: string, kind: ActionKind, actor: Actor): Block | null {
  const profile = state.profiles[clinicId];
  if (!profile) return "notFound";
  if (!actor.permissions.includes(`clinics.${kind}`)) return "permission";
  const { account } = profile;
  const sub = state.overview.subscriptions.find((s) => s.clinicId === clinicId);
  const live = sub !== undefined && sub.status !== "canceled";
  switch (kind) {
    case "suspend":
      return account === "active" ? null : account === "suspended" ? "already" : "accountClosed";
    case "reactivate":
      return account === "suspended" ? null : account === "active" ? "notSuspended" : "accountClosed";
    case "cancel_subscription":
      return live ? null : "already";
    case "close":
      return account === "closed" || account === "deleted" ? "already" : live ? "cancelFirst" : null;
    case "delete_data":
      return account === "deleted" ? "already" : account === "closed" ? null : "closeFirst";
  }
}

/** وقت يتقدم دائماً، حتى يبقى ترتيب السجل صحيحاً. */
function tick(state: State, now: Date) {
  const last = Date.parse(state.overview.source.asOf);
  const at = new Date(Math.max(now.getTime(), last + 1000)).toISOString();
  state.overview.source.asOf = at;
  return at;
}

export function applyAction(state: State, clinicId: string, kind: ActionKind, reason: string, actor: Actor, now = new Date()) {
  const block = blockedBy(state, clinicId, kind, actor);
  const profile = state.profiles[clinicId];
  if (block || !profile) return block ?? "notFound";
  const at = tick(state, now);
  if (kind === "suspend") profile.account = "suspended";
  if (kind === "reactivate") profile.account = "active";
  if (kind === "close") {
    profile.account = "closed";
    profile.site = "draft";
  }
  if (kind === "cancel_subscription") {
    const sub = state.overview.subscriptions.find((s) => s.clinicId === clinicId)!;
    sub.status = "canceled";
    sub.endedAt = at;
    state.overview.events.push({ id: `${clinicId}-cancel-${at}`, clinicId, kind: "cancel", at });
  }
  if (kind === "delete_data") {
    Object.assign(profile, { account: "deleted", email: "", domain: null, staff: [], usage: { ...profile.usage, storageMb: 0, doctors: 0, branches: 0 } });
    const clinic = state.overview.clinics.find((c) => c.id === clinicId)!;
    clinic.name = profile.code;
    clinic.city = "";
    for (const t of state.tickets) if (t.clinicId === clinicId) {
      delete state.platform.messages[t.id];
      delete state.platform.assignees[t.id];
    }
    state.tickets = state.tickets.filter((t) => t.clinicId !== clinicId);
    state.overview.tickets = state.overview.tickets.filter((t) => t.clinicId !== clinicId);
  }
  profile.lastActivity = at;
  appendAudit(state.audit, { clinicId, kind, actor: actor.name, reason, at });
  return null;
}

export function createClinic(state: State, input: z.infer<typeof createSchema>, actor: Actor, now = new Date()) {
  if (!actor.permissions.includes("clinics.create")) return { error: "permission" as const };
  const { overview, profiles } = state;
  if (!overview.plans.some((p) => p.id === input.planId)) return { error: "plan" as const };
  if (Object.values(profiles).some((p) => p.email.toLowerCase() === input.email)) return { error: "emailTaken" as const };
  const at = tick(state, now);
  const n = overview.clinics.length + 1;
  const id = `c${n}`;
  const price = { starter: 4900, professional: 9900, multi_location: 19900 }[input.planId] ?? 0;
  overview.clinics.push({ id, name: input.name, city: input.city, createdAt: at });
  overview.subscriptions.push({ id: `s${n}`, clinicId: id, planId: input.planId, status: "trialing", interval: "month", amountCents: price, currency: "EUR", paidFrom: null, endedAt: null });
  overview.events.push({ id: `${id}-signup`, clinicId: id, kind: "signup", at });
  profiles[id] = {
    id, code: `CLN-${1000 + n}`, specialty: input.specialty, email: input.email, locale: input.locale, timeZone: "Europe/Berlin",
    account: "active", site: "draft", domain: null, lastActivity: at, staff: [],
    usage: { storageMb: 0, storageLimitMb: planLimits[input.planId]?.storageMb ?? 0, doctors: 0, branches: 0 },
  };
  appendAudit(state.audit, { clinicId: id, kind: "create", actor: actor.name, reason: null, at });
  return { id };
}
