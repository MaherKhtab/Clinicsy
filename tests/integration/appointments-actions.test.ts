import { beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { useTestDatabase } from "../helpers/db";
import { nextWeekday, seedDemoClinic } from "../helpers/fixtures";
import { zonedToUtc } from "@/lib/time";
import { withTenant } from "@/lib/db/tenant";
import { appointments } from "@/lib/db/schema";
import { bookByStaff, cancelByStaff, getAppointmentDetail, listAppointmentMessages, rescheduleByStaff } from "@/modules/appointments/service";
import { listWorkingHours } from "@/modules/branches/service";
import { bookingFromForm, cancelFromForm, rescheduleFromForm } from "@/app/app/[clinic]/appointment-input";

useTestDatabase();
const TZ = "Europe/Berlin";
let A: Awaited<ReturnType<typeof seedDemoClinic>>;
let day: string;
const fd = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const patient = (n: string) => ({ fullName: n, email: `${n.toLowerCase().replace(/\s/g, "")}@a.test`, preferredLocale: "de" as const, consentMarketing: false });
const row = (id: string) => withTenant(A.ctx, async (tx) => (await tx.select().from(appointments).where(eq(appointments.id, id)))[0]!);

beforeAll(async () => {
  A = await seedDemoClinic({ timezone: TZ });
  day = nextWeekday(3, 3, TZ);
});

describe("appointment actions on the real backend", () => {
  it("stores the booking channel and books once for a repeated request id", async () => {
    const input = { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(day, "09:00", TZ), patient: patient("Phone Caller") };
    const extra = bookingFromForm({ source: "phone", requestId: "3f0609d4-ae54-4bb7-a2ef-560775a8baf6" });
    const a = await bookByStaff(A.ctx, { ...input, ...extra });
    const b = await bookByStaff(A.ctx, { ...input, ...extra });
    expect(b.id).toBe(a.id);
    expect((await row(a.id)).source).toBe("phone");
  });
  it("cancels a confirmed appointment with the chosen reason and note", async () => {
    const a = await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(day, "10:00", TZ), patient: patient("Lena Kurz") });
    expect((await row(a.id)).status).toBe("confirmed");
    await cancelByStaff(A.ctx, a.id, cancelFromForm(fd({ reason: "doctor", note: "Krank" })));
    expect(await row(a.id)).toMatchObject({ status: "cancelled", cancelReason: "doctor", cancelNote: "Krank" });
  });
  it("moves an appointment to another doctor", async () => {
    const a = await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(day, "11:00", TZ), patient: patient("Omar Haddad") });
    const { start, doctorId } = rescheduleFromForm(fd({ slot: `${zonedToUtc(day, "14:00", TZ).toISOString()}|${A.doctor2.id}` }));
    await rescheduleByStaff(A.ctx, a.id, start, { doctorId });
    expect((await row(a.id)).doctorId).toBe(A.doctor2.id);
  });
  it("lists the messages queued for one appointment, newest first, without recipient details", async () => {
    const a = await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(day, "15:00", TZ), patient: patient("Mira Sand") });
    const list = await listAppointmentMessages(A.ctx, a.id);
    expect(list.map((m) => m.kind).sort()).toEqual(["appointment_confirmation", "appointment_reminder"]);
    expect(Object.keys(list[0]!).sort()).toEqual(["at", "id", "kind", "status"]);
    const other = await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(day, "16:00", TZ), patient: { ...patient("No Mail"), email: "" } });
    expect(await listAppointmentMessages(A.ctx, other.id)).toEqual([]);
  });
  it("names the member behind each history event (for \"last status change: who, when\")", async () => {
    const a = await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(day, "13:00", TZ), patient: patient("Named Event") });
    const d = await getAppointmentDetail(A.ctx, a.id);
    expect(d.events[0]).toMatchObject({ type: "created", actorKind: "staff", actorName: "Owner Test" });
  });
  it("reads every working-hours row of the clinic for the calendar (branch and doctor rows)", async () => {
    const rows = await listWorkingHours(A.ctx);
    expect(rows.filter((r) => r.doctorId === null && r.kind === "open")).toHaveLength(6);
    expect(rows.filter((r) => r.kind === "break")).toHaveLength(5);
    expect(rows[0]).toMatchObject({ branchId: A.branch.id, start: expect.stringMatching(/^\d{2}:\d{2}/) });
  });
});
