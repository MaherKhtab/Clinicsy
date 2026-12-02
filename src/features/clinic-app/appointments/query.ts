import { z } from "zod";
import { fold } from "@/lib/text";
import { buildHref, dayParam, oneOf, pageParam, paginate, param } from "@/lib/url";
import { statuses, type Workspace } from "../contract";
import { addDays, clock } from "../time";

export const periods = ["today", "tomorrow", "week", "month", "past", "all"] as const;
export const listQuery = z.object({ period: param.pipe(z.enum(periods).catch("today")), from: dayParam, to: dayParam, doctor: param, service: param, branch: param, status: oneOf(statuses), page: pageParam });
export type ListQuery = z.infer<typeof listQuery>;
export const BASE = "/workspace/appointments";
export const listHref = (q: ListQuery, change: Partial<ListQuery> = {}) => buildHref(BASE, q, change, { period: "today" });

/** نطاق مكتوب يتقدم على الفترة الجاهزة. */
export function range(q: ListQuery, today: string): [from: string, to: string] {
  if (q.from || q.to) return [q.from || "0000", q.to || "9999"];
  const ahead = { today: [0, 0], tomorrow: [1, 1], week: [0, 6], month: [0, 29] } as const;
  if (q.period === "all") return ["0000", "9999"];
  if (q.period === "past") return ["0000", addDays(today, -1)];
  const [a, b] = ahead[q.period];
  return [addDays(today, a), addDays(today, b)];
}

export function findAppointments(w: Workspace, q: ListQuery, search: string) {
  const [from, to] = range(q, w.now.slice(0, 10));
  const needle = fold(search);
  const key = (a: { day: string; start: number; id: string }) => `${a.day}T${clock(a.start)}`;
  const base = w.appointments.filter(
    (a) =>
      a.day >= from && a.day <= to && (!q.doctor || a.doctorId === q.doctor) && (!q.service || a.serviceId === q.service) && (!q.branch || a.branchId === q.branch) &&
      (!needle || fold(a.ref).includes(needle) || fold(w.patients[a.patientId]?.name ?? "").includes(needle)),
  );
  const rows = base.filter((a) => !q.status || a.status === q.status).sort((a, b) => key(a).localeCompare(key(b)) || a.id.localeCompare(b.id));
  // السابقة: الأحدث أولاً.
  if (q.period === "past" && !q.from && !q.to) rows.reverse();
  return { rows, counts: Object.fromEntries(statuses.map((s) => [s, base.filter((a) => a.status === s).length])) as Record<(typeof statuses)[number], number>, all: base.length };
}
export const page = (rows: Workspace["appointments"], wanted: number) => paginate(rows, wanted, 15);

export const EXPORT_MAX = 500;
/** خلية تبدأ بعلامة معادلة تُنفَّذ في Excel، فتُسبق بفاصلة علوية. */
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
export function toCsv(w: Workspace, rows: Workspace["appointments"]) {
  const name = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? "";
  const lines = rows.slice(0, EXPORT_MAX).map((a) => [a.ref, a.day, clock(a.start), String(a.duration), name(w.doctors, a.doctorId), name(w.services, a.serviceId), name(w.branches, a.branchId), a.status, a.source]);
  return `﻿${[["ref", "date", "time", "minutes", "doctor", "service", "branch", "status", "source"], ...lines].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
