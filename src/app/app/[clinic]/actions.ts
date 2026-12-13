"use server";

/**
 * All dashboard mutations. Each action re-derives identity + membership + permissions on the
 * server from the session cookie and the clinic slug; no role or clinic_id is accepted from the form.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formToObject, runAction, type ActionState } from "@/lib/action";
import { requireUserForAction } from "@/modules/auth/session";
import { loadClinicContext } from "@/modules/rbac/context";
import { advanceOnboarding, getClinicSettings, updateClinicSettings } from "@/modules/clinics/service";
import {
  createBranch, createExceptionLocal, deleteException, setBranchActive, setWeeklyHours, updateBranch,
} from "@/modules/branches/service";
import { createDoctor, setDoctorActive, updateDoctor } from "@/modules/doctors/service";
import { createService, setServiceActive, updateService } from "@/modules/services/service";
import { createPatient, erasePatient, listPatients, updatePatient } from "@/modules/patients/service";
import { bookByStaff, cancelByStaff, rescheduleByStaff, setStatusByStaff } from "@/modules/appointments/service";
import { inviteStaff, revokeInvitation, setMemberStatus } from "@/modules/memberships/service";
import { createRole, deleteRole, setMemberRole, updateRole } from "@/modules/rbac/roles";
import { applyTemplate, publish, restoreVersion, saveDraft, getEditorState } from "@/modules/website/service";
import { addDomain, removeDomain, verifyDomain } from "@/modules/domains/service";
import { createCheckoutSession, createPortalSession } from "@/modules/billing/service";
import { AppError } from "@/lib/errors";
import { cookies } from "next/headers";
import { themeFromForm } from "./website-input";
import { isSettingsPart, mergeSettings } from "./settings-input";
import { bookingFromForm, cancelFromForm, rescheduleFromForm, apSearchValue } from "./appointment-input";
import type { PlanKey } from "@/lib/db/schema";

async function ctxFor(slug: string) {
  const user = await requireUserForAction();
  return { ctx: await loadClinicContext(user.id, slug), user };
}

const base = (slug: string) => `/app/${slug}`;

/** Parses the weekly-hours grid: day{0..6}_open, day{n}_start, day{n}_end, day{n}_bstart, day{n}_bend. */
function parseHoursGrid(o: Record<string, unknown>) {
  const rows: { weekday: number; startTime: string; endTime: string; kind: "open" | "break" }[] = [];
  for (let d = 0; d < 7; d++) {
    if (!o[`day${d}_open`]) continue;
    rows.push({ weekday: d, startTime: String(o[`day${d}_start`]), endTime: String(o[`day${d}_end`]), kind: "open" });
    if (o[`day${d}_bstart`] && o[`day${d}_bend`]) {
      rows.push({ weekday: d, startTime: String(o[`day${d}_bstart`]), endTime: String(o[`day${d}_bend`]), kind: "break" });
    }
  }
  return rows;
}

// ----- onboarding -----------------------------------------------------------
export async function onboardingBranchAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const o = formToObject(fd);
    const b = await createBranch(ctx, { ...o, timezone: ctx.clinic.timezone });
    await setWeeklyHours(ctx, { branchId: b.id, doctorId: null, rows: parseHoursGrid(o) });
    await advanceOnboarding(ctx, 2);
  });
  if (res.ok) redirect(`${base(slug)}/onboarding`);
  return res;
}

export async function onboardingServiceAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const o = formToObject(fd);
    await createService(ctx, { ...o, priceCents: o.price ? Math.round(Number(o.price) * 100) : null, isPublic: true });
    await advanceOnboarding(ctx, 3);
  });
  if (res.ok) redirect(`${base(slug)}/onboarding`);
  return res;
}

export async function onboardingDoctorAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await createDoctor(ctx, formToObject(fd));
    await advanceOnboarding(ctx, 4);
  });
  if (res.ok) redirect(`${base(slug)}/onboarding`);
  return res;
}

export async function onboardingWebsiteAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let verified = true;
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await applyTemplate(ctx, String(fd.get("templateKey") ?? "ophthalmology"));
    // Unverified owners finish onboarding; publishing waits for the e-mail confirmation (P1-2).
    if (fd.get("publishNow") && ctx.emailVerified) await publish(ctx);
    await advanceOnboarding(ctx, 5);
    verified = ctx.emailVerified;
  });
  if (res.ok) redirect(`${base(slug)}?welcome=1${verified ? "" : "&verify=1"}`);
  return res;
}

// ----- settings -------------------------------------------------------------
export async function settingsAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await updateClinicSettings(ctx, formToObject(fd));
    revalidatePath(base(slug), "layout");
  });
}

/** One settings page (general or region): its own fields over the stored row, so the other page's values are kept. */
export async function settingsPartAction(slug: string, part: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    if (!isSettingsPart(part)) throw new AppError("VALIDATION", "invalid_part");
    const { ctx } = await ctxFor(slug);
    await updateClinicSettings(ctx, mergeSettings(await getClinicSettings(ctx), part, fd));
    revalidatePath(base(slug), "layout");
  });
}

// ----- branches / hours / exceptions --------------------------------------
export async function createBranchAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    id = (await createBranch(ctx, formToObject(fd))).id;
    revalidatePath(`${base(slug)}/branches`, "layout");
  });
  if (res.ok) redirect(`${base(slug)}/branches/${id}?created=1`);
  return res;
}

export async function updateBranchAction(slug: string, branchId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await updateBranch(ctx, branchId, formToObject(fd));
    revalidatePath(`${base(slug)}/branches`, "layout");
  });
}

export async function toggleBranchAction(slug: string, branchId: string, active: boolean, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setBranchActive(ctx, branchId, active);
    revalidatePath(`${base(slug)}/branches`, "layout");
  });
}

export async function hoursAction(slug: string, branchId: string, doctorId: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setWeeklyHours(ctx, { branchId, doctorId, rows: parseHoursGrid(formToObject(fd)) });
    revalidatePath(base(slug), "layout");
  });
}

export async function createExceptionAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const o = formToObject(fd);
    // Converted in the service with the branch's time zone; an empty end time closes the whole last day.
    await createExceptionLocal(ctx, {
      branchId: o.branchId ? String(o.branchId) : null,
      doctorId: o.doctorId ? String(o.doctorId) : null,
      fromDate: String(o.fromDate ?? ""), fromTime: o.fromTime ? String(o.fromTime) : null,
      toDate: String(o.toDate ?? ""), toTime: o.toTime ? String(o.toTime) : null,
      kind: "closed",
      reason: o.reason ? String(o.reason) : null,
    });
    revalidatePath(`${base(slug)}/branches`, "layout");
  });
}

export async function deleteExceptionAction(slug: string, id: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await deleteException(ctx, id);
    revalidatePath(`${base(slug)}/branches`, "layout");
  });
}

// ----- doctors / services -------------------------------------------------
export async function createDoctorAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    id = (await createDoctor(ctx, formToObject(fd))).id;
    revalidatePath(`${base(slug)}/doctors`, "layout");
  });
  if (res.ok) redirect(`${base(slug)}/doctors/${id}?created=1`);
  return res;
}

export async function updateDoctorAction(slug: string, doctorId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await updateDoctor(ctx, doctorId, formToObject(fd));
    revalidatePath(`${base(slug)}/doctors`, "layout");
  });
}

export async function toggleDoctorAction(slug: string, doctorId: string, active: boolean, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setDoctorActive(ctx, doctorId, active);
    revalidatePath(`${base(slug)}/doctors`, "layout");
  });
}

function serviceInput(o: Record<string, unknown>) {
  return { ...o, priceCents: o.price ? Math.round(Number(o.price) * 100) : null, isPublic: Boolean(o.isPublic) };
}

export async function createServiceAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    id = (await createService(ctx, serviceInput(formToObject(fd)))).id;
    revalidatePath(`${base(slug)}/services`, "layout");
  });
  if (res.ok) redirect(`${base(slug)}/services/${id}?created=1`);
  return res;
}

export async function updateServiceAction(slug: string, serviceId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await updateService(ctx, serviceId, serviceInput(formToObject(fd)));
    revalidatePath(`${base(slug)}/services`, "layout");
  });
}

export async function toggleServiceAction(slug: string, serviceId: string, active: boolean, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setServiceActive(ctx, serviceId, active);
    revalidatePath(`${base(slug)}/services`, "layout");
  });
}

// ----- patients -------------------------------------------------------------
export async function createPatientAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    id = (await createPatient(ctx, formToObject(fd))).id;
  });
  if (res.ok) redirect(`${base(slug)}/patients/${id}?created=1`);
  return res;
}

export async function updatePatientAction(slug: string, patientId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await updatePatient(ctx, patientId, formToObject(fd));
    revalidatePath(`${base(slug)}/patients/${patientId}`);
  });
}

export async function erasePatientAction(slug: string, patientId: string, _: ActionState): Promise<ActionState> {
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await erasePatient(ctx, patientId);
  });
  if (res.ok) redirect(`${base(slug)}/patients`);
  return res;
}

// ----- appointments ---------------------------------------------------------
function revalidateAppointments(slug: string, id: string) {
  revalidatePath(`${base(slug)}/appointments/${id}`);
  revalidatePath(`${base(slug)}/appointments`);
  revalidatePath(`${base(slug)}/appointments/calendar`);
}

/** Appointment search text: kept in a short-lived cookie, never in the URL, because it is often a patient's name. */
export async function apSearchAction(slug: string, text: string): Promise<void> {
  await ctxFor(slug);
  const value = apSearchValue(text);
  const jar = await cookies();
  const path = `${base(slug)}/appointments`;
  if (value) jar.set("clinicsy_ap_search", value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path, maxAge: 1800 });
  else jar.delete({ name: "clinicsy_ap_search", path });
}

/** Patient search text: kept in a short-lived cookie scoped to the patients pages, never in the URL. */
export async function ptSearchAction(slug: string, text: string): Promise<void> {
  await ctxFor(slug);
  const value = apSearchValue(text);
  const jar = await cookies();
  const path = `${base(slug)}/patients`;
  if (value) jar.set("clinicsy_pt_search", value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path, maxAge: 1800 });
  else jar.delete({ name: "clinicsy_pt_search", path });
}

/** Patient picker of the new-appointment form: up to 8 matches by name, email or phone (needs patients.read). */
export async function findPatientsAction(slug: string, q: string): Promise<{ id: string; fullName: string; email: string | null; phone: string | null }[]> {
  const { ctx } = await ctxFor(slug);
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return [];
  const rows = await listPatients(ctx, term);
  return rows.slice(0, 8).map((p) => ({ id: p.id, fullName: p.fullName, email: p.email, phone: p.phone }));
}

export async function staffBookAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  let id = "";
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const o = formToObject(fd);
    if (!o.slot) throw new AppError("VALIDATION", "slot_required");
    const [startsAt, doctorId] = String(o.slot).split("|");
    const patient = o.patientId ? undefined : {
      fullName: o.fullName, email: o.email, phone: o.phone, preferredLocale: o.preferredLocale ?? ctx.clinic.defaultLocale, consentMarketing: false,
    };
    const appt = await bookByStaff(ctx, {
      branchId: o.branchId, serviceId: o.serviceId, doctorId, startsAt,
      patientId: o.patientId || undefined, patient, patientNote: o.patientNote, ...bookingFromForm(o),
    });
    id = appt.id;
  });
  if (res.ok) redirect(`${base(slug)}/appointments/${id}?created=1`);
  return res;
}

export async function cancelAppointmentAction(slug: string, id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await cancelByStaff(ctx, id, cancelFromForm(fd));
    revalidateAppointments(slug, id);
  });
}

export async function rescheduleAppointmentAction(slug: string, id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const { start, doctorId } = rescheduleFromForm(fd);
    await rescheduleByStaff(ctx, id, start, { doctorId });
    revalidateAppointments(slug, id);
  });
}

export async function statusAction(slug: string, id: string, status: "confirmed" | "completed" | "no_show", _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setStatusByStaff(ctx, id, status);
    revalidateAppointments(slug, id);
    revalidatePath(`${base(slug)}/dashboard`);
  });
}

// ----- staff ----------------------------------------------------------------
export async function inviteAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await inviteStaff(ctx, formToObject(fd));
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}

export async function revokeInviteAction(slug: string, id: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await revokeInvitation(ctx, id);
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}

export async function memberStatusAction(slug: string, id: string, status: "active" | "disabled", _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setMemberStatus(ctx, id, status);
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}

// ----- website / domains ----------------------------------------------------
export async function saveDraftAction(slug: string, draftJson: string): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await saveDraft(ctx, JSON.parse(draftJson));
  });
}

export async function publishAction(slug: string): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const r = await publish(ctx);
    revalidatePath(`${base(slug)}/website`, "layout");
    return { data: { versionNumber: r.versionNumber } };
  });
}

/** Applies a template to the draft, then opens the live editor on it. */
export async function applyTemplateAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await applyTemplate(ctx, String(fd.get("templateKey")));
    revalidatePath(`${base(slug)}/website`, "layout");
  });
  if (res.ok) redirect(`${base(slug)}/website/editor`);
  return res;
}

/** Colours & typography: one fixed palette and a font, saved into the draft (published from the editor). */
export async function themeAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const theme = themeFromForm(fd);
    const { draft } = await getEditorState(ctx);
    await saveDraft(ctx, { ...draft, theme });
    revalidatePath(`${base(slug)}/website`, "layout");
  });
}

export async function restoreVersionAction(slug: string, versionId: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await restoreVersion(ctx, versionId);
    revalidatePath(`${base(slug)}/website`, "layout");
  });
}

export async function addDomainAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await addDomain(ctx, String(fd.get("hostname") ?? ""));
    revalidatePath(`${base(slug)}/domains`);
  });
}

export async function verifyDomainAction(slug: string, id: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    const ok = await verifyDomain(ctx, id);
    revalidatePath(`${base(slug)}/domains`);
    if (!ok) throw new AppError("CONFLICT", "dns_record_not_found");
  });
}

export async function removeDomainAction(slug: string, id: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await removeDomain(ctx, id);
    revalidatePath(`${base(slug)}/domains`);
  });
}

// ----- billing --------------------------------------------------------------
export async function checkoutAction(slug: string, plan: PlanKey, _: ActionState): Promise<ActionState> {
  let url = "";
  const res = await runAction(async () => {
    const { ctx, user } = await ctxFor(slug);
    url = await createCheckoutSession(ctx, plan, user.email);
  });
  if (res.ok) redirect(url);
  return res;
}

export async function portalAction(slug: string, _: ActionState): Promise<ActionState> {
  let url = "";
  const res = await runAction(async () => {
    const { ctx } = await ctxFor(slug);
    url = await createPortalSession(ctx);
  });
  if (res.ok) redirect(url);
  return res;
}

// ----- custom roles (P2-2) ---------------------------------------------------
function roleInput(fd: FormData) {
  const o = formToObject(fd);
  return { name: o.name, permissions: (o.permissions as string[] | undefined) ?? [] };
}

export async function createRoleAction(slug: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await createRole(ctx, roleInput(fd));
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}

export async function updateRoleAction(slug: string, roleId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await updateRole(ctx, roleId, roleInput(fd));
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}

export async function deleteRoleAction(slug: string, roleId: string, _: ActionState): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await deleteRole(ctx, roleId);
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}

export async function memberRoleAction(slug: string, membershipId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  return runAction(async () => {
    const { ctx } = await ctxFor(slug);
    await setMemberRole(ctx, membershipId, String(fd.get("role") ?? ""));
    revalidatePath(`${base(slug)}/staff`, "layout");
  });
}
