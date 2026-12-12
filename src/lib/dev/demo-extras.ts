import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { withTenant } from "@/lib/db/tenant";
import {
  appointmentEvents, appointments, branches, clinics, doctorServices, doctors, patients, services, workingHours,
  type AppointmentSource, type AppointmentStatus,
} from "@/lib/db/schema";
import { addDaysISO, localDate, weekdayOf, zonedToUtc } from "@/lib/time";

/**
 * Development only: fills the demo clinic with enough to look like a working clinic — three branches,
 * five services, five doctors (one without hours), a dozen patients and four weeks of appointments in every
 * status, pending requests included. Idempotent: a second run changes nothing.
 */
export async function seedDemoExtras(clinicId: string, userId: string) {
  return withTenant({ clinicId, userId }, async (tx) => {
    const [clinic] = await tx.select({ timezone: clinics.timezone }).from(clinics).where(eq(clinics.id, clinicId));
    if (!clinic) throw new Error("clinic not found");
    const tz = clinic.timezone;
    const existingBranches = await tx.select().from(branches).where(eq(branches.clinicId, clinicId));
    if (existingBranches.some((b) => b.name === "فرع المزة")) return { skipped: true };

    // Branches: rename the first one, add two.
    const main = existingBranches[0]!;
    await tx.update(branches).set({ name: "الفرع الرئيسي", address: "شارع الثورة 12", city: "دمشق" }).where(eq(branches.id, main.id));
    const added = await tx.insert(branches).values([
      { clinicId, name: "فرع المزة", address: "أوتوستراد المزة 40", city: "دمشق", phone: "+963 11 611 2233", timezone: tz },
      { clinicId, name: "فرع المالكي", address: "شارع المالكي 7", city: "دمشق", phone: "+963 11 333 4455", timezone: tz },
    ]).returning();
    const branchIds = [main.id, ...added.map((b) => b.id)];
    // Opening hours for the new branches: Sat–Thu 09:00–17:00.
    await tx.insert(workingHours).values(added.flatMap((b) => [6, 0, 1, 2, 3, 4].map((weekday) => (
      { clinicId, branchId: b.id, doctorId: null, weekday, startTime: "09:00", endTime: "17:00", kind: "open" as const }
    ))));

    // Services: rename the check-up, add four.
    const [checkup] = await tx.select().from(services).where(eq(services.clinicId, clinicId));
    await tx.update(services).set({ name: "فحص عام" }).where(eq(services.id, checkup!.id));
    const newServices = await tx.insert(services).values([
      { clinicId, name: "استشارة جلدية", durationMinutes: 30, priceCents: 15000 },
      { clinicId, name: "تنظيف بشرة", durationMinutes: 45, priceCents: 25000 },
      { clinicId, name: "جلسة ليزر", durationMinutes: 60, priceCents: 40000 },
      { clinicId, name: "مراجعة", durationMinutes: 15, priceCents: null },
    ]).returning();
    const serviceRows = [checkup!, ...newServices];

    // Doctors: rename the two, add three (the last one has no hours of her own).
    const oldDoctors = await tx.select().from(doctors).where(eq(doctors.clinicId, clinicId));
    const names = ["د. أحمد يوسف", "د. مريم سعيد"];
    const specs = ["أمراض جلدية", "تجميل"];
    for (const [i, d] of oldDoctors.slice(0, 2).entries()) {
      await tx.update(doctors).set({ displayName: names[i]!, specialty: specs[i]! }).where(eq(doctors.id, d.id));
    }
    const newDoctors = await tx.insert(doctors).values([
      { clinicId, displayName: "د. سارة الحسن", specialty: "ليزر وتجميل" },
      { clinicId, displayName: "د. عمر خليل", specialty: "أمراض جلدية" },
      { clinicId, displayName: "د. ليلى نصّار", specialty: "طب عام" },
    ]).returning();
    const doctorRows = [...oldDoctors.slice(0, 2), ...newDoctors];
    const links = doctorRows.flatMap((d) => serviceRows.map((s) => ({ clinicId, doctorId: d.id, serviceId: s.id })));
    await tx.insert(doctorServices).values(links).onConflictDoNothing();
    // Personal hours at the main branch for the first four doctors.
    const personal: [number, string, string][] = [[0, "09:00", "15:00"], [1, "10:00", "17:00"], [2, "12:00", "17:00"], [3, "09:00", "13:00"]];
    await tx.insert(workingHours).values(personal.flatMap(([i, start, end]) => [1, 2, 3, 4, 5].map((weekday) => (
      { clinicId, branchId: main.id, doctorId: doctorRows[i]!.id, weekday, startTime: start, endTime: end, kind: "open" as const }
    ))));

    const patientRows = await tx.insert(patients).values([
      ["ليان الأحمد", "+963 944 120 331"], ["كريم الشامي", "+963 933 410 221"], ["نور حداد", "+963 955 712 004"],
      ["يوسف العلي", "+963 988 301 550"], ["هالة منصور", "+963 944 876 112"], ["سامر قاسم", "+963 932 665 870"],
      ["رنا درويش", "+963 999 214 403"], ["طارق عيسى", "+963 951 300 780"], ["دانة صبّاغ", "+963 947 512 690"],
      ["مازن حمدان", "+963 936 118 245"], ["سلمى بكري", "+963 993 742 316"], ["فادي نجار", "+963 958 020 917"],
    ].map(([fullName, phone], i) => ({
      clinicId, fullName: fullName!, phone: phone!, preferredLocale: "ar" as const, consentPrivacyAt: new Date(),
      email: i % 3 === 0 ? `patient${i + 1}@example.test` : null,
    }))).returning();

    // Four weeks of appointments, deterministic (a small LCG), never overlapping per doctor.
    let seed = 7;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
    const today = localDate(new Date(), tz);
    const now = Date.now();
    const sources: AppointmentSource[] = ["public", "public", "phone", "desk", "staff"];
    const times = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "13:00", "13:30", "14:00", "15:00", "15:30", "16:00"];
    const rows: (typeof appointments.$inferInsert)[] = [];
    for (let day = -14; day <= 14; day++) {
      const date = addDaysISO(today, day);
      if (weekdayOf(date) === 5) continue; // Friday: closed
      for (const doctor of doctorRows) {
        const count = 2 + Math.floor(rnd() * 3);
        const chosen = [...new Set(Array.from({ length: count }, () => pick(times)))].sort();
        let free = 0;
        for (const time of chosen) {
          const service = pick(serviceRows);
          const startsAt = zonedToUtc(date, time, tz);
          const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
          if (startsAt.getTime() < free) continue;
          free = endsAt.getTime();
          const past = startsAt.getTime() < now;
          const r = rnd();
          const status: AppointmentStatus = past
            ? (r < 0.72 ? "completed" : r < 0.86 ? "no_show" : "cancelled")
            : (r < 0.7 ? "confirmed" : r < 0.88 ? "pending" : "cancelled");
          const source = status === "pending" ? "public" : pick(sources);
          rows.push({
            clinicId, branchId: day % 3 === 0 ? pick(branchIds) : main.id, doctorId: doctor.id, serviceId: service.id,
            patientId: pick(patientRows).id, startsAt, endsAt, blockedUntil: endsAt, status, source,
            cancelReason: status === "cancelled" ? pick(["patient", "clinic", "doctor"] as const) : null,
            patientNote: rnd() < 0.2 ? "أفضّل موعداً صباحياً إن أمكن" : null,
            createdByUserId: source === "public" ? null : userId,
            createdAt: new Date(Math.min(startsAt.getTime(), now) - (2 + Math.floor(rnd() * 6)) * 86_400_000),
          });
        }
      }
    }
    // Overlaps with older demo appointments are skipped by the calendar's exclusion constraint.
    const inserted = await tx.insert(appointments).values(rows).onConflictDoNothing().returning();
    const events = inserted.flatMap((a) => {
      const created = {
        clinicId, appointmentId: a.id, type: "created", actorKind: a.source === "public" ? "patient" as const : "staff" as const,
        actorUserId: a.source === "public" ? null : userId, data: { startsAt: a.startsAt.toISOString(), doctorId: a.doctorId, source: a.source },
        createdAt: a.createdAt,
      };
      if (a.status === "pending" || a.status === "confirmed") return [created];
      const at = a.status === "cancelled" ? new Date(a.createdAt.getTime() + 86_400_000) : a.endsAt;
      const type = a.status === "cancelled" ? "cancelled" : `status.${a.status}`;
      return [created, { clinicId, appointmentId: a.id, type, actorKind: "staff" as const, actorUserId: userId, data: { from: "confirmed" }, createdAt: at }];
    });
    for (let i = 0; i < events.length; i += 200) await tx.insert(appointmentEvents).values(events.slice(i, i + 200));
    const pending = inserted.filter((a) => a.status === "pending").length;
    return { skipped: false, branches: added.length, services: newServices.length, doctors: newDoctors.length, patients: patientRows.length, appointments: inserted.length, pending };
  });
}

/** Ids for the demo owner, looked up by the demo clinic slug. */
export async function demoIds(slug: string, email: string) {
  const { withPlatform } = await import("@/lib/db/tenant");
  const { users, clinicMemberships: memberships } = await import("@/lib/db/schema");
  return withPlatform(async (tx) => {
    const [c] = await tx.select({ id: clinics.id }).from(clinics).where(eq(clinics.slug, slug));
    const [u] = await tx.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (!c || !u) return null;
    const [m] = await tx.select({ id: memberships.id }).from(memberships).where(and(eq(memberships.clinicId, c.id), inArray(memberships.userId, [u.id])));
    return m ? { clinicId: c.id, userId: u.id } : null;
  });
}
