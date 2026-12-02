import { z } from "zod";
import type { State } from "@/features/clinics/contract";
import { fold } from "@/lib/text";
import { dayParam, localDay, oneOf, pageParam, paginate, param } from "@/lib/url";
import { membershipsOf } from "./commands";
import { clinicRoles, priorities, ticketStatuses } from "./contract";

const common = { q: param, page: pageParam };
export const userFilters = z.object({ ...common, status: oneOf(["active", "locked"]), verified: oneOf(["yes", "no"]), role: oneOf([...clinicRoles, "platform"]) });
export const ticketFilters = z.object({ ...common, status: oneOf(ticketStatuses), priority: oneOf(priorities), assignee: param });
export const areas = ["users", "clinics", "product", "support", "settings"] as const;
export const logFilters = z.object({ ...common, area: oneOf(areas), from: dayParam, to: dayParam });

export function areaOf(kind: string): (typeof areas)[number] {
  if (/^(session|sessions|person|recovery)_/.test(kind)) return "users";
  if (/^(template|feature|flag)_/.test(kind)) return "product";
  if (/^(ticket|reply|alert)_/.test(kind)) return "support";
  if (/^(settings|key|backup)_/.test(kind)) return "settings";
  return "clinics";
}

export function queryUsers(state: State, f: z.infer<typeof userFilters>) {
  const q = fold(f.q);
  const rows = state.platform.persons
    .map((p) => ({ ...p, memberships: membershipsOf(state, p.id), platformRole: state.platform.roles.find((r) => r.personId === p.id)?.role, sessions: state.platform.sessions.filter((s) => s.personId === p.id).length }))
    .filter((p) =>
      (!q || [p.name, p.email, ...p.memberships.map((m) => m.clinicName)].some((v) => fold(v).includes(q))) &&
      (!f.status || (f.status === "locked") === p.locked) &&
      (!f.verified || (f.verified === "yes") === Boolean(p.verifiedAt)) &&
      (!f.role || (f.role === "platform" ? Boolean(p.platformRole) : p.memberships.some((m) => m.role === f.role))))
    .sort((a, b) => Number(Boolean(b.platformRole)) - Number(Boolean(a.platformRole)) || a.name.localeCompare(b.name));
  return paginate(rows, f.page, 12);
}

export function queryTickets(state: State, f: z.infer<typeof ticketFilters>) {
  const clinic = new Map(state.overview.clinics.map((c) => [c.id, c.name]));
  const q = fold(f.q);
  const rows = state.tickets
    .map((t) => ({ ...t, clinicName: clinic.get(t.clinicId) ?? t.clinicId, assignee: state.platform.assignees[t.id] ?? "" }))
    .filter((t) => (!q || [t.subject, t.clinicName].some((v) => fold(v).includes(q))) && (!f.status || t.status === f.status) && (!f.priority || t.priority === f.priority) && (!f.assignee || (f.assignee === "none" ? !t.assignee : t.assignee === f.assignee)))
    .sort((a, b) => Number(a.status === "solved") - Number(b.status === "solved") || priorities.indexOf(a.priority) - priorities.indexOf(b.priority) || a.openedAt.localeCompare(b.openedAt));
  return paginate(rows, f.page, 12);
}

/** هدف مقروء بدل المعرّف، إن كان السجل ما زال موجوداً. */
export function readableTarget(state: State, e: State["audit"][number]) {
  const person = (id: string) => state.platform.persons.find((p) => p.id === id)?.name ?? id;
  if (e.clinicId) return state.overview.clinics.find((c) => c.id === e.clinicId)?.name ?? e.clinicId;
  if (!e.target) return "";
  const [head = "", ...rest] = e.target.split(", ");
  if (areaOf(e.kind) === "users") return [person(head), ...rest].join(", ");
  if (e.kind.startsWith("ticket_")) return state.tickets.find((t) => t.id === head)?.subject ?? head;
  return e.target;
}

export function queryLog(state: State, f: z.infer<typeof logFilters>) {
  const day = localDay(state.overview.source.timeZone);
  const q = fold(f.q);
  const rows = state.audit
    .map((e) => ({ ...e, shown: readableTarget(state, e) }))
    .filter((e) => (!q || [e.actor, e.reason ?? "", e.shown].some((v) => fold(v).includes(q))) && (!f.area || areaOf(e.kind) === f.area) && (!f.from || day(e.at) >= f.from) && (!f.to || day(e.at) <= f.to))
    .reverse();
  return paginate(rows, f.page, 15);
}
