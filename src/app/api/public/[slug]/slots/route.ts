import { z } from "zod";
import { withTenant } from "@/lib/db/tenant";
import { AppError } from "@/lib/errors";
import { clientIp, errorResponse } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { DATE_RE } from "@/lib/time";
import { getClinicBySlug } from "@/modules/clinics/service";
import { computeAvailableSlots, uniqueStarts } from "@/modules/availability/service";

export const dynamic = "force-dynamic";

const q = z.object({
  branchId: z.string().uuid(),
  serviceId: z.string().uuid(),
  doctorId: z.string().uuid().optional().or(z.literal("")).transform((v) => v || undefined),
  date: z.string().regex(DATE_RE),
});

/** Public availability. Exposes only start times (and doctor id when chosen) — never other patients' data. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    if (!(await rateLimit(`slots:${clientIp(req)}`, 120, 60_000)).ok) throw new AppError("RATE_LIMITED");
    const clinic = await getClinicBySlug((await params).slug);
    if (!clinic || clinic.status !== "active") throw new AppError("NOT_FOUND", "clinic");
    const input = q.parse(Object.fromEntries(new URL(req.url).searchParams));
    const slots = await withTenant({ clinicId: clinic.id }, async (tx) => {
      const { services } = await import("@/lib/db/schema");
      const { and, eq } = await import("drizzle-orm");
      const [svc] = await tx.select({ isPublic: services.isPublic }).from(services)
        .where(and(eq(services.clinicId, clinic.id), eq(services.id, input.serviceId)));
      if (!svc?.isPublic) return [];
      return computeAvailableSlots(tx, { clinicId: clinic.id, ...input, enforceBookingWindow: true });
    });
    const list = input.doctorId ? slots : uniqueStarts(slots);
    return Response.json({ slots: list.map((s) => ({ start: s.start.toISOString(), doctorId: input.doctorId ? s.doctorId : null })) });
  } catch (e) {
    return errorResponse(e, req);
  }
}
