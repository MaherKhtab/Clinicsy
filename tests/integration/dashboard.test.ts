import { beforeAll, describe, expect, it } from "vitest";
import { useTestDatabase } from "../helpers/db";
import { nextWeekday, seedDemoClinic } from "../helpers/fixtures";
import { zonedToUtc } from "@/lib/time";
import { loadClinicContext } from "@/modules/rbac/context";
import { bookByStaff, bookPublic, cancelByStaff } from "@/modules/appointments/service";
import { acceptInvitation, inviteStaff } from "@/modules/memberships/service";
import { createService } from "@/modules/services/service";
import { setWeeklyHours } from "@/modules/branches/service";
import { addDomain } from "@/modules/domains/service";
import { getActivity, getAlerts, getStats, getTodayCards, getUpcoming } from "@/modules/dashboard/service";

useTestDatabase();
const TZ = "Europe/Berlin";
type Seed = Awaited<ReturnType<typeof seedDemoClinic>>;
let A: Seed;
let day: string;
let doctorCtx: Awaited<ReturnType<typeof loadClinicContext>>;
let receptionCtx: Awaited<ReturnType<typeof loadClinicContext>>;
const p = (name: string, email: string) => ({ fullName: name, email, preferredLocale: "de" as const, consentMarketing: false });

async function member(email: string, roleKey: "doctor" | "receptionist", doctorId?: string) {
  const { token } = await inviteStaff(A.ctx, { email, roleKey, doctorId });
  const { userId } = await acceptInvitation(token, { newAccount: { fullName: email, password: "Member-pass-123" } });
  return loadClinicContext(userId, A.slug);
}

beforeAll(async () => {
  A = await seedDemoClinic({ timezone: TZ });
  day = nextWeekday(2, 3, TZ); // a Tuesday at least 3 days ahead
  const at = (time: string) => zonedToUtc(day, time, TZ);
  await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: at("09:00"), patient: p("Maria Müller", "maria@a.test") });
  await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor2.id, startsAt: at("10:00"), patient: p("Mario Rossi", "mario@a.test") });
  const c = await bookByStaff(A.ctx, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: at("11:00"), patient: p("Lena Kurz", "lena@a.test") });
  await cancelByStaff(A.ctx, c.id, "test");
  await bookPublic(A.clinicId, { branchId: A.branch.id, serviceId: A.service.id, doctorId: A.doctor.id, startsAt: at("14:00"), consentPrivacy: true, patient: p("Web Patient", "web@a.test") });
  doctorCtx = await member("doc2@a.test", "doctor", A.doctor2.id);
  receptionCtx = await member("desk@a.test", "receptionist");
});

describe("dashboard today cards", () => {
  it("counts the day's appointments by status, relative to the given moment", async () => {
    const cards = await getTodayCards(A.ctx, zonedToUtc(day, "09:30", TZ));
    expect(cards).toMatchObject({ total: 3, confirmed: 3, pending: 0, cancelled: 1, upcoming: 2 });
  });
  it("counts website bookings by the day they were made, whatever their date", async () => {
    expect((await getTodayCards(A.ctx)).fromWebsite).toBe(1);
  });
  it("shows a doctor only their own appointments", async () => {
    const cards = await getTodayCards(doctorCtx, zonedToUtc(day, "08:00", TZ));
    expect(cards).toMatchObject({ total: 1, confirmed: 1, cancelled: 0 });
    const up = await getUpcoming(doctorCtx, "30d", zonedToUtc(day, "08:00", TZ));
    expect(up.rows.map((r) => r.doctorName)).toEqual(["Dr. B"]);
  });
});

describe("dashboard upcoming", () => {
  it("lists pending and confirmed appointments from now, with the patient shortened", async () => {
    const up = await getUpcoming(A.ctx, "today", zonedToUtc(day, "09:30", TZ));
    expect(up.rows.map((r) => r.patient)).toEqual(["Mario R.", "Web P."]);
    expect(up.total).toBe(2);
  });
});

describe("dashboard permissions", () => {
  it("keeps alerts and statistics from a receptionist", async () => {
    await expect(getAlerts(receptionCtx)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(getStats(receptionCtx, "7d")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});

describe("dashboard alerts", () => {
  it("reports a service without doctors and an unverified domain", async () => {
    await createService(A.ctx, { name: "Orphan", durationMinutes: 20, bufferMinutes: 0, priceCents: 0, isPublic: true });
    await addDomain(A.ctx, `praxis-${Date.now()}.example.com`);
    const kinds = (await getAlerts(A.ctx)).map((a) => a.kind);
    expect(kinds).toContain("service_no_doctor");
    expect(kinds).toContain("domain_unverified");
    expect(kinds).not.toContain("doctor_no_hours");
  });
  it("reports doctors who cannot be booked once the branch has no opening hours", async () => {
    await setWeeklyHours(A.ctx, { branchId: A.branch.id, doctorId: null, rows: [] });
    const alert = (await getAlerts(A.ctx)).find((a) => a.kind === "doctor_no_hours");
    expect(alert?.count).toBe(2);
  });
});

describe("dashboard statistics and activity", () => {
  it("aggregates the period and masks small breakdown groups", async () => {
    const s = await getStats(A.ctx, "7d", zonedToUtc(day, "18:00", TZ));
    expect(s).toMatchObject({ total: 4, cancelled: 1, completed: 0, noShow: 0 });
    expect(s.perDay.at(-1)).toMatchObject({ day, count: 4 });
    // seed plan decides whether breakdowns exist; when present, a group of 3 is masked
    if (s.byService) expect(s.byService).toEqual([{ name: "Check-up", count: "few" }]);
  });
  it("lists bookings, and the site publication for those who may read the audit log", async () => {
    const owner = await getActivity(A.ctx, "30d");
    expect(owner.map((e) => e.kind)).toContain("booking.created");
    expect(owner.map((e) => e.kind)).toContain("website.published");
    const doc = await getActivity(doctorCtx, "30d");
    expect(doc.every((e) => e.kind.startsWith("booking."))).toBe(true);
    expect(doc.filter((e) => e.kind === "booking.created")).toHaveLength(1);
  });
});
