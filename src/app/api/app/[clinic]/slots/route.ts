import { z } from "zod";
import { withTenant } from "@/lib/db/tenant";
import { AppError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { DATE_RE } from "@/lib/time";
import { getCurrentUser } from "@/modules/auth/session";
import { loadClinicContext } from "@/modules/rbac/context";
import { assertBranchScope, assertCan, scopedDoctorId } from "@/modules/rbac/policy";
import { computeAvailableSlots } from "@/modules/availability/service";

export const dynamic = "force-dynamic";

const q = z.object({
  branchId: z.string().uuid(),
  serviceId: z.string().uuid(),
  doctorId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || undefined),
  date: z.string().regex(DATE_RE),
  exclude: z.string().uuid().optional(),
});

/** Staff slot search (no lead-time restriction). Session + membership + permission checked server-side. */
export async function GET(req: Request, { params }: { params: Promise<{ clinic: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new AppError("UNAUTHENTICATED");
    const ctx = await loadClinicContext(user.id, (await params).clinic);
    assertCan(ctx, "appointments.read");
    const input = q.parse(Object.fromEntries(new URL(req.url).searchParams));
    assertBranchScope(ctx, input.branchId);
    const slots = await withTenant(ctx, (tx) => computeAvailableSlots(tx, {
      clinicId: ctx.clinicId, branchId: input.branchId, serviceId: input.serviceId, doctorId: input.doctorId,
      date: input.date, enforceBookingWindow: false, excludeAppointmentId: input.exclude,
    }));
    const own = scopedDoctorId(ctx);
    const doctorScoped = own ? slots.filter((s) => s.doctorId === own) : slots;
    return Response.json({ slots: doctorScoped.map((s) => ({ start: s.start.toISOString(), doctorId: s.doctorId })) });
  } catch (e) {
    return errorResponse(e, req);
  }
}
