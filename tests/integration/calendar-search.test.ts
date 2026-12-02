import { beforeAll, describe, expect, it } from "vitest";
import { useTestDatabase } from "../helpers/db";
import { nextWeekday, seedDemoClinic } from "../helpers/fixtures";
import { zonedToUtc, addDaysISO } from "@/lib/time";
import { bookByStaff, listAppointments, searchAppointments } from "@/modules/appointments/service";
import { acceptInvitation, inviteStaff } from "@/modules/memberships/service";
import { loadClinicContext } from "@/modules/rbac/context";

useTestDatabase();
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let A: Seed, B: Seed;
const TZ = "Europe/Berlin";

beforeAll(async () => {
  A = await seedDemoClinic();
  B = await seedDemoClinic();
  const monday = nextWeekday(1), wednesday = addDaysISO(monday, 2);
  const p = (name: string, email: string) => ({ fullName: name, email, preferredLocale: "de" as const, consentMarketing: false });
  await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(monday, "09:00", TZ), patient: p("Maria Müller", "maria@a.test") });
  await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor2.id, startsAt: zonedToUtc(wednesday, "10:00", TZ), patient: p("Mario Rossi", "mario@a.test") });
  await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: zonedToUtc(wednesday, "11:00", TZ), patient: p("100%_Literal", "lit@a.test") });
  await bookByStaff(B.ctx, { branchId: B.branch.id, serviceId: B.service.id, doctorId: B.doctor.id, startsAt: zonedToUtc(monday, "09:00", TZ), patient: p("Maria Other-Clinic", "maria@b.test") });
});

describe("P1-5 weekly calendar & search", () => {
  it("week range returns all appointments of the week, filterable by doctor", async () => {
    const monday = nextWeekday(1);
    const range = { from: zonedToUtc(monday, "00:00", TZ), to: zonedToUtc(addDaysISO(monday, 7), "00:00", TZ) };
    expect((await listAppointments(A.ctx, range)).length).toBe(3);
    const onlyB = await listAppointments(A.ctx, { ...range, doctorId: A.doctor2.id });
    expect(onlyB.map((a) => a.patientName)).toEqual(["Mario Rossi"]);
  });

  it("search matches name/e-mail, never another clinic's patients", async () => {
    const r = await searchAppointments(A.ctx, "mari");
    expect(r.map((x) => x.patientName).sort()).toEqual(["Maria Müller", "Mario Rossi"]);
    expect((await searchAppointments(A.ctx, "maria@b.test"))).toEqual([]);
  });

  it("treats LIKE wildcards literally and validates length", async () => {
    expect((await searchAppointments(A.ctx, "100%_")).map((x) => x.patientName)).toEqual(["100%_Literal"]);
    expect(await searchAppointments(A.ctx, "%%")).toEqual([]);
    await expect(searchAppointments(A.ctx, "a")).rejects.toThrow();
  });

  it("a doctor's search only returns their own appointments", async () => {
    const { token } = await inviteStaff(A.ctx, { email: "docb@a.test", roleKey: "doctor", doctorId: A.doctor2.id });
    const { userId } = await acceptInvitation(token, { newAccount: { fullName: "Doc B", password: "Doctor-pass-12" } });
    const doc = await loadClinicContext(userId, A.slug);
    expect((await searchAppointments(doc, "mari")).map((x) => x.patientName)).toEqual(["Mario Rossi"]);
  });
});
