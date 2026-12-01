"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fold } from "@/lib/text";
import { availability, book, inScope, resend, reschedule, setStatus, type Actor, type Availability, type Result } from "./booking";
import { can, cancelReasons, createSchema, type Workspace } from "./contract";
import { transact } from "./db";
import { CLINIC_COOKIE, findCurrent, getMemberships, SEARCH_COOKIE } from "./store";

export async function chooseClinic(form: FormData) {
  const id = String(form.get("clinicId") ?? "");
  if (!(await getMemberships()).some((m) => m.clinicId === id)) redirect("/workspace");
  const jar = await cookies();
  jar.set(CLINIC_COOKIE, id, { path: "/", maxAge: 31_536_000, sameSite: "lax", httpOnly: true });
  jar.delete({ name: SEARCH_COOKIE, path: "/workspace" });
  redirect("/workspace/dashboard");
}

/** clinicId المُرسل هو ما كان ظاهراً للمستخدم. إن بدّل العيادة في تبويب آخر نرفض بدل أن نكتب في الخطأ. */
async function current(clinicId: unknown) {
  const { user, member, workspace } = await findCurrent();
  return member && workspace && member.clinicId === clinicId ? { w: workspace, actor: { name: user.name, member } } : null;
}

export type FormState = { errors: Record<string, string>; attempt: number };

export async function createAppointment(prev: FormState, form: FormData): Promise<FormState> {
  const fail = (errors: FormState["errors"]) => ({ errors, attempt: prev.attempt + 1 });
  const c = await current(form.get("clinicId"));
  if (!c || !can.book(c.actor.member.role)) return fail({ form: "permission" });
  const raw = Object.fromEntries(form);
  const parsed = createSchema.safeParse(raw);
  if (!parsed.success) {
    const errors = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), String(i.path[0])]));
    // superRefine لا يعمل إن فشل حقل آخر، فنجمع أخطاء المريض هنا حتى تظهر كلها معاً.
    if (!raw.patientId && raw.mode === "existing") errors.patientId = "patientId";
    else if (!raw.patientId) {
      if (String(raw.patient ?? "").trim().length < 3) errors.patient = "patient";
      if (!/^\+?[\d\s()/-]{6,20}$/.test(String(raw.phone ?? "").trim())) errors.phone = "phone";
    }
    if (errors.patientId) {
      delete errors.patient;
      delete errors.phone;
    }
    return fail(errors);
  }
  const result = transact(c.w.clinicId, (w) => book(w, parsed.data, c.actor));
  if (!result.ok) return fail(result.error === "taken" ? { time: "taken" } : result.error === "permission" ? { form: "permission" } : { [result.error]: result.error });
  revalidatePath("/workspace", "layout");
  redirect(`/workspace/appointments/${result.id}?created=1`);
}

export async function getSlots(clinicId: string, q: { doctorId: string; serviceId: string; day: string; exclude?: string }): Promise<Availability> {
  const c = await current(clinicId);
  const doctor = c?.w.doctors.find((d) => d.id === q?.doctorId);
  if (!c || !doctor || !can.book(c.actor.member.role) || !inScope(c.actor.member, { doctorId: doctor.id, branchId: doctor.branchId }) || !z.iso.date().safeParse(q.day).success) return { slots: [], reason: "invalid" };
  return availability(c.w, { doctorId: doctor.id, serviceId: String(q.serviceId), day: q.day, exclude: q.exclude && String(q.exclude) });
}

export type PatientHit = { id: string; name: string; end: string };
/** ستة على الأكثر، وآخر أرقام الهاتف فقط للتمييز بين اسمين متشابهين. */
export async function findPatients(clinicId: string, text: string): Promise<PatientHit[]> {
  const c = await current(clinicId);
  const q = fold(String(text).trim());
  if (!c || !can.book(c.actor.member.role) || q.length < 2) return [];
  return Object.entries(c.w.patients)
    .filter(([, p]) => fold(p.name).includes(q) || p.phone.replace(/\D/g, "").endsWith(q))
    .slice(0, 6)
    .map(([id, p]) => ({ id, name: p.name, end: p.phone.replace(/\D/g, "").slice(-3) }));
}

/** كل تعديل يمر من هنا: القراءة والفحص والكتابة وتسجيل الحدث في transaction واحدة. */
async function commit(clinicId: string, rule: (w: Workspace, actor: Actor) => Result): Promise<string | null> {
  const c = await current(clinicId);
  if (!c) return "permission";
  const r = transact(clinicId, (w) => rule(w, c.actor));
  revalidatePath("/workspace", "layout");
  return r.ok ? null : r.error;
}

const statusInput = z.object({
  clinicId: z.string(), id: z.string(), version: z.number().int(), to: z.enum(["confirmed", "completed", "no_show", "cancelled"]),
  cancel: z.object({ reason: z.enum(cancelReasons).exclude(["expired"]), note: z.string().trim().max(200) }).optional(),
});
/** null = تم. غير ذلك مفتاح الخطأ. */
export async function changeStatus(input: z.input<typeof statusInput>): Promise<string | null> {
  const p = statusInput.safeParse(input);
  if (!p.success) return "reason";
  const { clinicId, id, version, to, cancel } = p.data;
  return commit(clinicId, (w, actor) => setStatus(w, id, version, to, actor, cancel));
}

const moveInput = z.object({ clinicId: z.string(), id: z.string(), version: z.number().int(), doctorId: z.string(), day: z.iso.date(), time: z.string().regex(/^\d\d:\d\d$/) });
export async function moveAppointment(input: z.input<typeof moveInput>): Promise<string | null> {
  const p = moveInput.safeParse(input);
  if (!p.success) return "time";
  const { clinicId, id, version, ...to } = p.data;
  return commit(clinicId, (w, actor) => reschedule(w, id, version, to, actor));
}

const noticeInput = z.object({ clinicId: z.string(), id: z.string(), version: z.number().int(), kind: z.enum(["reminder", "confirmation"]) });
export async function sendNotice(input: z.input<typeof noticeInput>): Promise<string | null> {
  const p = noticeInput.safeParse(input);
  if (!p.success) return "transition";
  const { clinicId, id, version, kind } = p.data;
  return commit(clinicId, (w, actor) => resend(w, id, version, actor, kind));
}

/** نص البحث قد يكون اسم مريض، فيُحفظ في cookie قصيرة ولا يدخل الرابط ولا سجلات الخادم. */
export async function setSearch(clinicId: string, text: string) {
  const jar = await cookies();
  const q = String(text).trim().slice(0, 80);
  if (q && (await current(clinicId))) jar.set(SEARCH_COOKIE, JSON.stringify([clinicId, q]), { path: "/workspace", maxAge: 900, sameSite: "strict", httpOnly: true });
  else jar.delete({ name: SEARCH_COOKIE, path: "/workspace" });
}
