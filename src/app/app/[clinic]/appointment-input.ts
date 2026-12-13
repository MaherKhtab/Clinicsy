import { AppError } from "@/lib/errors";

/** Form parsing of the appointment actions (kept out of the "use server" file so it can be unit-tested). */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SOURCES = ["staff", "phone", "desk"] as const;
const REASONS = ["patient", "clinic", "doctor", "other"] as const;

export function bookingFromForm(o: Record<string, unknown>): { source: (typeof SOURCES)[number]; requestId?: string } {
  const source = SOURCES.find((s) => s === o.source) ?? "staff";
  const requestId = typeof o.requestId === "string" && UUID_RE.test(o.requestId) ? o.requestId : undefined;
  return { source, requestId };
}

export function cancelFromForm(fd: FormData): { reason: (typeof REASONS)[number]; note: string | null } {
  const reason = REASONS.find((r) => r === fd.get("reason")) ?? "other";
  const note = String(fd.get("note") ?? "").trim();
  return { reason, note: note || null };
}

/** The slot value is "<ISO start>|<doctor id>" (SlotPicker). */
export function rescheduleFromForm(fd: FormData): { start: Date; doctorId?: string } {
  const slot = String(fd.get("slot") ?? "");
  if (!slot) throw new AppError("VALIDATION", "slot_required");
  const [start, doctorId] = slot.split("|");
  return { start: new Date(start!), doctorId: doctorId && UUID_RE.test(doctorId) ? doctorId : undefined };
}

/** The stored appointment search: trimmed, at most 80 characters, and empty below 2 (the backend search needs 2). */
export function apSearchValue(text: string): string {
  const v = text.trim().slice(0, 80);
  return v.length >= 2 ? v : "";
}

export const isAppointmentId = (id: string) => UUID_RE.test(id);
/** Any row id in a path (patients, appointments): a UUID, else the page is not found without a query. */
export const isRowId = isAppointmentId;
