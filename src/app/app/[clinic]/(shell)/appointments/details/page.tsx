import { redirect } from "next/navigation";
import { NoPermission } from "@/components/ui";
import { addDaysISO, localDate, zonedToUtc } from "@/lib/time";
import { can } from "@/modules/rbac/policy";
import { listAppointments } from "@/modules/appointments/service";
import { pageContext } from "@/app/app/[clinic]/_page";
import { nextUpcoming } from "@/features/clinic-appointments/query";

/** The sidebar's "appointment details", as in the workspace: opens the next appointment, or the list when there is none. */
export default async function AppointmentDetailsEntry({ params }: { params: Promise<{ clinic: string }> }) {
  const { ctx, t, base } = await pageContext(params);
  if (!can(ctx, "appointments.read")) return <NoPermission text={t("state.noPermission")} />;
  const tz = ctx.clinic.timezone;
  const today = localDate(new Date(), tz);
  const rows = await listAppointments(ctx, { from: new Date(), to: zonedToUtc(addDaysISO(today, 31), "00:00", tz) });
  const next = nextUpcoming(rows, new Date());
  redirect(next ? `${base}/appointments/${next.id}` : `${base}/appointments`);
}
