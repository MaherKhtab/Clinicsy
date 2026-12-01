import { z } from "zod";

/** شكل بيانات لوحة العيادة المطلوب من السيرفر. */
const id = z.string().min(1);
const stamp = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);

export const roles = ["owner", "admin", "doctor", "receptionist"] as const;
export type Role = (typeof roles)[number];
export const statuses = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;
export type ApptStatus = (typeof statuses)[number];
export const sources = ["website", "phone", "desk"] as const;
export const cancelReasons = ["patient", "clinic", "doctor", "other", "expired"] as const;
export type CancelReason = (typeof cancelReasons)[number];
export const siteFields = ["logo", "about", "phone", "imprint"] as const;

export const appointmentSchema = z.strictObject({
  id, ref: z.string(), version: z.number().int(), day: z.iso.date(), start: z.number().int(), duration: z.number().int().positive(), doctorId: id, serviceId: id, branchId: id, patientId: id,
  status: z.enum(statuses), source: z.enum(sources), createdAt: stamp,
  /** ملاحظة إدارية فقط، لا معلومات سريرية. */
  note: z.string().max(500),
  /** حجز مؤقت: يسقط بعد هذا الوقت إن لم يؤكَّد. */
  holdUntil: stamp.nullable(),
  cancel: z.strictObject({ reason: z.enum(cancelReasons), note: z.string().max(200) }).nullable(),
  payment: z.strictObject({ status: z.enum(["paid", "refund_due"]), amountCents: z.number().int(), currency: z.string().length(3) }).nullable(),
});
export type Appointment = z.infer<typeof appointmentSchema>;

export const workspaceSchema = z.strictObject({
  clinicId: id,
  now: stamp,
  timeZone: z.string(),
  policy: z.strictObject({ bufferMin: z.number().int(), allowOverlap: z.boolean(), cancelHours: z.number(), moveHours: z.number(), notify: z.boolean() }),
  /** doctorId: null = إجازة للعيادة كلها. لا يُخزَّن سبب شخصي. */
  leaves: z.array(z.strictObject({ id, doctorId: id.nullable(), from: z.iso.date(), to: z.iso.date() })),
  resources: z.array(z.strictObject({ id, kind: z.string(), name: z.string(), branchId: id })),
  log: z.array(z.strictObject({ id, apptId: id, at: stamp, actor: z.string(), kind: z.enum(["created", "status", "moved", "message", "expired"]), from: z.string().nullable(), to: z.string().nullable(), note: z.string() })),
  messages: z.array(z.strictObject({ id, apptId: id, at: stamp, kind: z.enum(["confirmation", "reminder", "changed", "cancelled"]) })),
  requests: z.record(z.string(), z.string()),
  exports: z.array(z.strictObject({ at: stamp, actor: z.string(), rows: z.number().int() })),
  branches: z.array(z.strictObject({ id, name: z.string() })),
  /** hours: سبعة أيام من الإثنين. null = لم يحدد ساعات عمله بعد. */
  doctors: z.array(z.strictObject({ id, name: z.string(), branchId: id, hours: z.array(z.tuple([z.number(), z.number()]).nullable()).length(7).nullable() })),
  services: z.array(z.strictObject({ id, name: z.string(), duration: z.number(), doctorIds: z.array(id), resource: z.string().nullable() })),
  patients: z.record(z.string(), z.strictObject({ name: z.string(), phone: z.string() })),
  appointments: z.array(appointmentSchema),
  events: z.array(z.strictObject({ id, kind: z.enum(["booked", "moved", "cancelled", "service", "publish"]), at: stamp, serviceId: id.nullable(), doctorId: id.nullable() })),
  failedReminders: z.array(z.strictObject({ id, at: stamp })),
  site: z.strictObject({ published: z.boolean(), missing: z.array(z.enum(siteFields)), domain: z.strictObject({ host: z.string(), status: z.enum(["verified", "pending", "failed"]) }).nullable() }),
});
export type Workspace = z.infer<typeof workspaceSchema>;

export type Member = { clinicId: string; role: Role; doctorId: string | null; /** null = كل الفروع */ branchIds: string[] | null };

const managers = (r: Role) => r === "owner" || r === "admin";
export const can = { book: (r: Role) => r !== "doctor", stats: managers, alerts: managers, export: managers };
/** الخطة الأساسية تعرض الملخص فقط. */
export const hasBreakdown = (planId: string | undefined) => planId === "professional" || planId === "multi_location";

/** ما يصل إلى المتصفح عن الموعد: اسم مختصر فقط، بلا هاتف ولا رقم مريض. */
export type ApptRow = { id: string; version: number; ref: string; day: string; start: number; duration: number; doctor: string; service: string; branch: string; patient: string; status: ApptStatus; source: Appointment["source"] };

/** دقائق صلاحية الحجز المؤقت. 0 = موعد مؤكد. */
export const holds = [0, 30, 120, 1440] as const;
export const createSchema = z
  .object({
    requestId: z.uuid(),
    patientId: z.string().max(40).catch(""),
    patient: z.string().trim().max(80).catch(""),
    phone: z.string().trim().max(20).catch(""),
    branchId: z.string().min(1),
    serviceId: z.string().min(1),
    doctorId: z.string().min(1),
    day: z.iso.date(),
    time: z.string().regex(/^\d\d:\d\d$/),
    source: z.enum(sources),
    note: z.string().trim().max(500).catch(""),
    hold: z.coerce.number<string>().pipe(z.union([z.literal(0), z.literal(30), z.literal(120), z.literal(1440)])),
  })
  .superRefine((v, ctx) => {
    if (v.patientId) return;
    if (v.patient.length < 3) ctx.addIssue({ code: "custom", path: ["patient"], message: "patient" });
    if (!/^\+?[\d\s()/-]{6,20}$/.test(v.phone)) ctx.addIssue({ code: "custom", path: ["phone"], message: "phone" });
  });
