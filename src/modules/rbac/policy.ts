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

/** Record-level rule for appointments: doctors only see/act on their own calendar. */
export function canAccessAppointment(ctx: ClinicContext, appt: { branchId: string; doctorId: string }): boolean {
  if (!inBranchScope(ctx, appt.branchId)) return false;
  if (ctx.doctorId && ctx.roleKey === "doctor" && appt.doctorId !== ctx.doctorId) return false;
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
    doctorId: ctx.roleKey === "doctor" ? ctx.doctorId : null,
  };
}
