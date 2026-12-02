import { getLocale } from "next-intl/server";
import { NextResponse, type NextRequest } from "next/server";
import { EXPORT_MAX, findAppointments, listQuery, toCsv } from "@/features/clinic-app/appointments/query";
import { scope } from "@/features/clinic-app/compute";
import { localize } from "@/features/clinic-app/content-i18n";
import { can } from "@/features/clinic-app/contract";
import { transact } from "@/features/clinic-app/db";
import { findCurrent, getSearch } from "@/features/clinic-app/store";

/** POST لأنه يكتب في سجل التصدير، وحتى لا يُستدعى برابط من موقع آخر. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return new NextResponse(null, { status: 403 });
  const { user, member, workspace } = await findCurrent();
  const form = await request.formData();
  if (!member || !workspace || !can.export(member.role) || form.get("clinicId") !== member.clinicId) return new NextResponse(null, { status: 403 });
  const w = scope(localize(workspace, await getLocale()), member);
  const { rows } = findAppointments(w, listQuery.parse(Object.fromEntries(form)), await getSearch(member.clinicId));
  transact(member.clinicId, (fresh) => fresh.exports.push({ at: fresh.now, actor: user.name, rows: Math.min(rows.length, EXPORT_MAX) }));
  return new NextResponse(toCsv(w, rows), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="appointments-${workspace.now.slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
