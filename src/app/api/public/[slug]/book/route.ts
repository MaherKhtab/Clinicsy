import { AppError } from "@/lib/errors";
import { clientIp, errorResponse } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { getClinicBySlug } from "@/modules/clinics/service";
import { bookPublic } from "@/modules/appointments/service";

export const dynamic = "force-dynamic";

/**
 * Public booking (no account). The clinic is resolved from the URL slug server-side; any clinicId in
 * the body is ignored. Same-origin check + rate limiting mitigate CSRF/abuse.
 */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) throw new AppError("FORBIDDEN", "cross_origin");
    if (!(await rateLimit(`book:${clientIp(req)}`, 10, 10 * 60_000)).ok) throw new AppError("RATE_LIMITED");
    const clinic = await getClinicBySlug((await params).slug);
    if (!clinic || clinic.status !== "active") throw new AppError("NOT_FOUND", "clinic");
    const body = await req.json().catch(() => null);
    const res = await bookPublic(clinic.id, body);
    return Response.json({ appointmentId: res.appointmentId, startsAt: res.startsAt.toISOString(), manageToken: res.manageToken }, { status: 201 });
  } catch (e) {
    return errorResponse(e, req);
  }
}
