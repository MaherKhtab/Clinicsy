import { AppError, forbidden } from "@/lib/errors";
import type { ClinicContext, Permission } from "./permissions";

export function can(ctx: ClinicContext, perm: Permission): boolean {
  return ctx.permissions.has(perm);
}

export function assertCan(ctx: ClinicContext, perm: Permission): void {
  if (!can(ctx, perm)) throw forbidden(perm);
}

/** Outward-facing actions (publish, invite, domains, payment) need a confirmed e-mail (P1-2). */
export function assertEmailVerified(ctx: ClinicContext): void {
  if (!ctx.emailVerified) throw new AppError("FORBIDDEN", "email_not_verified");
}

/** Mutations are blocked while the clinic is suspended by the platform owner. */
export function assertActive(ctx: ClinicContext): void {
  if (ctx.clinic.status !== "active") throw new AppError("FORBIDDEN", "Clinic is suspended");
}

export function inBranchScope(ctx: ClinicContext, branchId: string): boolean {
  return ctx.branchIds === null || ctx.branchIds.includes(branchId);
}

export function assertBranchScope(ctx: ClinicContext, branchId: string): void {
  if (!inBranchScope(ctx, branchId)) throw forbidden("branch-scope");
}

/** Owner and admin manage the whole clinic, even when they also treat patients themselves. */
export function isManager(ctx: ClinicContext): boolean {
  return ctx.roleKey === "owner" || ctx.roleKey === "admin";
}

/**
 * The doctor a member is limited to, or null. Any member linked to a doctor profile is limited to that
 * calendar unless they are a manager, whatever the role is called: moving a doctor to a custom role must
 * not open the other doctors' appointments (review point 1, Integration Report §6).
 */
export function scopedDoctorId(ctx: ClinicContext): string | null {
  return ctx.doctorId && !isManager(ctx) ? ctx.doctorId : null;
}

/** Record-level rule for appointments: doctors only see/act on their own calendar. */
export function canAccessAppointment(ctx: ClinicContext, appt: { branchId: string; doctorId: string }): boolean {
  if (!inBranchScope(ctx, appt.branchId)) return false;
  const own = scopedDoctorId(ctx);
  if (own && appt.doctorId !== own) return false;
  return true;
}

export function assertAppointmentAccess(ctx: ClinicContext, perm: Permission, appt: { branchId: string; doctorId: string }) {
  assertCan(ctx, perm);
  if (!canAccessAppointment(ctx, appt)) throw forbidden("record-scope");
}

/** Filter to apply to appointment listings for this member. */
export function appointmentScope(ctx: ClinicContext): { branchIds: readonly string[] | null; doctorId: string | null } {
  return {
    branchIds: ctx.branchIds,
    doctorId: scopedDoctorId(ctx),
  };
}
