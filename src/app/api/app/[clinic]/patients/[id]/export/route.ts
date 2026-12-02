import { AppError } from "@/lib/errors";
import { errorResponse } from "@/lib/http";
import { getCurrentUser } from "@/modules/auth/session";
import { loadClinicContext } from "@/modules/rbac/context";
import { assertCan } from "@/modules/rbac/policy";
import { exportPatient } from "@/modules/patients/service";

export const dynamic = "force-dynamic";

/** GDPR data export (Art. 15/20) as a JSON download. */
export async function GET(req: Request, { params }: { params: Promise<{ clinic: string; id: string }> }) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new AppError("UNAUTHENTICATED");
    const p = await params;
    const ctx = await loadClinicContext(user.id, p.clinic);
    assertCan(ctx, "patients.manage");
    const data = await exportPatient(ctx, p.id);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="patient-${p.id}.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    return errorResponse(e, req);
  }
}
