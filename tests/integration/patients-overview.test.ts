import { beforeAll, describe, expect, it } from "vitest";
import { useTestDatabase } from "../helpers/db";
import { seedDemoClinic } from "../helpers/fixtures";
import { withTenant } from "@/lib/db/tenant";
import { appointments } from "@/lib/db/schema";
import { createPatient, getPatient, listPatientsOverview } from "@/modules/patients/service";

useTestDatabase();
let A: Awaited<ReturnType<typeof seedDemoClinic>>;
const DAY = 86_400_000;

/** Writes an appointment row directly (past rows cannot be booked through the booking rules). */
async function put(patientId: string, offsetDays: number, status: "completed" | "no_show" | "cancelled" | "confirmed", hour = 9) {
  const startsAt = new Date(Math.floor(Date.now() / DAY) * DAY + offsetDays * DAY + hour * 3_600_000);
  const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
  await withTenant(A.ctx, (tx) => tx.insert(appointments).values({
    clinicId: A.ctx.clinicId, branchId: A.branch.id, doctorId: A.doctor.id, serviceId: A.service.id, patientId,
    startsAt, endsAt, blockedUntil: endsAt, status, source: "desk",
  }));
  return startsAt;
}

beforeAll(async () => {
  A = await seedDemoClinic({ timezone: "Europe/Berlin" });
});

describe("patients overview", () => {
  it("counts visits, no-shows and cancellations and finds the last visit and the next appointment", async () => {
    const p = await createPatient(A.ctx, { fullName: "Rana Darwish", phone: "+49 30 1234" });
    await put(p.id, -20, "completed");
    const last = await put(p.id, -3, "completed", 10);
    await put(p.id, -2, "no_show", 11);
    await put(p.id, -1, "cancelled", 12);
    const next = await put(p.id, 5, "confirmed");
    await put(p.id, 9, "cancelled", 13);
    const row = (await listPatientsOverview(A.ctx)).find((r) => r.id === p.id)!;
    expect(row).toMatchObject({ fullName: "Rana Darwish", phone: "+49 30 1234", email: null, visits: 2, noShows: 1, cancelled: 2 });
    expect(row.lastVisitAt?.getTime()).toBe(last.getTime());
    expect(row.nextAt?.getTime()).toBe(next.getTime());
  });
  it("lists a patient without appointments with zero counts and searches by name, phone or email", async () => {
    const p = await createPatient(A.ctx, { fullName: "Karim Shami", email: "karim@a.test" });
    const all = await listPatientsOverview(A.ctx);
    expect(all.find((r) => r.id === p.id)).toMatchObject({ visits: 0, noShows: 0, cancelled: 0, lastVisitAt: null, nextAt: null });
    expect((await listPatientsOverview(A.ctx, "karim@")).map((r) => r.id)).toEqual([p.id]);
    expect((await listPatientsOverview(A.ctx, "1234")).map((r) => r.fullName)).toEqual(["Rana Darwish"]);
  });
  it("adds the branch and the end time to a patient's appointment history", async () => {
    const p = await createPatient(A.ctx, { fullName: "Noor Haddad" });
    await put(p.id, -4, "completed");
    const { history } = await getPatient(A.ctx, p.id);
    expect(history[0]).toMatchObject({ branchName: A.branch.name, status: "completed" });
    expect(history[0]!.endsAt.getTime() - history[0]!.startsAt.getTime()).toBe(30 * 60_000);
  });
});
