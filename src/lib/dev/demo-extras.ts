import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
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

/**
 * Development only: richer patient files for the patients pages — birth dates, e-mails, consents and notes on
 * the demo patients, eight more patients (some new, some with missing details, two without appointments) and
 * visits from the last three months. Idempotent: skipped when "جود الخطيب" exists. Run after seedDemoExtras.
 */
export async function seedPatientExtras(clinicId: string, userId: string) {
  return withTenant({ clinicId, userId }, async (tx) => {
    const [clinic] = await tx.select({ timezone: clinics.timezone }).from(clinics).where(eq(clinics.id, clinicId));
    if (!clinic) throw new Error("clinic not found");
    const tz = clinic.timezone;
    const existing = await tx.select().from(patients).where(eq(patients.clinicId, clinicId));
    if (existing.some((p) => p.fullName === "جود الخطيب")) return { skipped: true };
    const DAY = 86_400_000;
    const now = Date.now();

    // Details on the dozen demo patients (and any other demo patient): every third keeps a gap on purpose.
    const notes = ["يفضّل الاتصال بعد الساعة 4 مساءً", "يحتاج موقف سيارات قريباً من المدخل", "يتواصل عبر ابنته", null, null];
    const live = existing.filter((p) => !p.deletedAt);
    for (const [i, p] of live.entries()) await tx.update(patients).set({
      dateOfBirth: i % 4 === 3 ? p.dateOfBirth : `${1958 + ((i * 7) % 47)}-${String(1 + (i * 5) % 12).padStart(2, "0")}-${String(1 + (i * 11) % 28).padStart(2, "0")}`,
      email: p.email ?? (i % 3 === 1 ? `patient${i + 100}@example.test` : null),
      consentMarketing: i % 2 === 0,
      adminNote: p.adminNote ?? notes[i % notes.length] ?? null,
      createdAt: new Date(now - (60 + ((i * 37) % 300)) * DAY),
      updatedAt: new Date(),
    }).where(eq(patients.id, p.id));

    const added = await tx.insert(patients).values([
      { fullName: "جود الخطيب", phone: "+963 944 551 018", email: "jood@example.test", dateOfBirth: "1994-03-22", consentMarketing: true, days: 6 },
      { fullName: "عمر السيد", phone: "+963 933 870 442", email: null, dateOfBirth: "1981-11-05", consentMarketing: false, days: 12 },
      { fullName: "ريم عبد الله", phone: null, email: "reem@example.test", dateOfBirth: null, consentMarketing: false, days: 3 },
      { fullName: "باسل يوسف", phone: "+963 955 120 909", email: "basel@example.test", dateOfBirth: "1969-07-14", consentMarketing: true, days: 140 },
      { fullName: "لمى حسن", phone: "+963 988 446 230", email: "lama@example.test", dateOfBirth: "2001-01-30", consentMarketing: true, days: 95 },
      { fullName: "Anna Schmidt", phone: "+49 30 5550 1234", email: "anna.schmidt@example.test", dateOfBirth: "1988-05-09", consentMarketing: false, days: 210, locale: "de" as const },
      { fullName: "نادر فرح", phone: "+963 999 310 775", email: null, dateOfBirth: null, consentMarketing: false, days: 1 },
      { fullName: "سارة منصور", phone: "+963 947 662 081", email: "sara.m@example.test", dateOfBirth: "1976-09-18", consentMarketing: true, days: 180 },
    ].map(({ days, locale, ...p }) => ({
      ...p, clinicId, preferredLocale: locale ?? ("ar" as const), consentPrivacyAt: new Date(now - days * DAY), createdAt: new Date(now - days * DAY),
      adminNote: p.fullName === "باسل يوسف" ? "يفضّل المواعيد الصباحية" : null,
    }))).returning();

    // Visits of the last three months (days -90 to -15), so the 90-day visit log and the files have history.
    const docs = await tx.select().from(doctors).where(and(eq(doctors.clinicId, clinicId), eq(doctors.isActive, true)));
    const svcs = await tx.select().from(services).where(and(eq(services.clinicId, clinicId), eq(services.isActive, true)));
    const brs = await tx.select().from(branches).where(eq(branches.clinicId, clinicId));
    const people = [...live, ...added.slice(3, 6), added[7]!];
    let seed = 11;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
    const today = localDate(new Date(), tz);
    const times = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00"];
    const rows: (typeof appointments.$inferInsert)[] = [];
    for (let day = -90; day <= -15; day++) {
      const date = addDaysISO(today, day);
      if (weekdayOf(date) === 5) continue;
      for (const time of times) {
        if (rnd() > 0.28) continue;
        const service = pick(svcs);
        const startsAt = zonedToUtc(date, time, tz);
        const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
        const r = rnd();
        const status: AppointmentStatus = r < 0.75 ? "completed" : r < 0.88 ? "no_show" : "cancelled";
        rows.push({
          clinicId, branchId: pick(brs).id, doctorId: pick(docs).id, serviceId: service.id, patientId: pick(people).id,
          startsAt, endsAt, blockedUntil: endsAt, status, source: pick(["phone", "desk", "public", "staff"] as const),
          cancelReason: status === "cancelled" ? pick(["patient", "clinic"] as const) : null,
          createdByUserId: userId, createdAt: new Date(startsAt.getTime() - 5 * DAY),
        });
      }
    }
    const inserted = await tx.insert(appointments).values(rows).onConflictDoNothing().returning();
    const events = inserted.flatMap((a) => [
      { clinicId, appointmentId: a.id, type: "created", actorKind: "staff" as const, actorUserId: userId, data: { startsAt: a.startsAt.toISOString(), doctorId: a.doctorId, source: a.source }, createdAt: a.createdAt },
      { clinicId, appointmentId: a.id, type: a.status === "cancelled" ? "cancelled" : `status.${a.status}`, actorKind: "staff" as const, actorUserId: userId, data: { from: "confirmed" }, createdAt: a.status === "cancelled" ? new Date(a.createdAt.getTime() + DAY) : a.endsAt },
    ]);
    for (let i = 0; i < events.length; i += 200) await tx.insert(appointmentEvents).values(events.slice(i, i + 200));
    return { skipped: false, updated: live.length, patients: added.length, visits: inserted.length };
  });
}

/** Ids for the demo owner, looked up by the demo clinic slug. */
/**
 * Development only: the team, branch and service details the management pages show — doctors' bios and emails,
 * service descriptions and buffers, four staff accounts (one disabled, one linked to a doctor), a custom role,
 * invitations in every state and a few branch closures. Idempotent: skipped once the reception account exists.
 */
export async function seedTeamExtras(clinicId: string, userId: string) {
  const { withPlatform } = await import("@/lib/db/tenant");
  const { users, roles, rolePermissions, clinicMemberships, invitations, availabilityExceptions } = await import("@/lib/db/schema");
  const { hashPassword, hashToken } = await import("@/lib/crypto");
  const passwordHash = await hashPassword("Demo-Password-1");
  return withPlatform(async (tx) => {
    // The fixture's first branch is created in another time zone than the clinic's; the demo works in one zone.
    const [zone] = await tx.select({ timezone: clinics.timezone }).from(clinics).where(eq(clinics.id, clinicId));
    await tx.update(branches).set({ timezone: zone!.timezone }).where(eq(branches.clinicId, clinicId));
    const [exists] = await tx.select({ id: users.id }).from(users).where(eq(users.email, "reception@clinicsy.test"));
    if (exists) return { skipped: true };
    const [clinic] = await tx.select({ timezone: clinics.timezone }).from(clinics).where(eq(clinics.id, clinicId));
    const tz = clinic!.timezone;
    const branchRows = await tx.select().from(branches).where(eq(branches.clinicId, clinicId)).orderBy(branches.createdAt);
    const doctorRows = await tx.select().from(doctors).where(eq(doctors.clinicId, clinicId)).orderBy(doctors.createdAt);
    const serviceRows = await tx.select().from(services).where(eq(services.clinicId, clinicId)).orderBy(services.createdAt);

    // Doctors: a short bio and a work email each.
    const bios = [
      "أخصائي أمراض جلدية بخبرة 15 عاماً، يهتم بحب الشباب والأكزيما والصدفية.",
      "طبيبة تجميل، تقدّم الحقن التجميلية وعلاجات تجديد البشرة.",
      "متخصصة في الليزر لإزالة الشعر وعلاج التصبغات.",
      "أخصائي جلدية، يتابع الأمراض الجلدية المزمنة عند الأطفال والكبار.",
      "طبيبة عامة، تستقبل الفحوص الدورية والمراجعات.",
    ];
    for (const [i, d] of doctorRows.entries()) {
      await tx.update(doctors).set({ bio: d.bio ?? bios[i % bios.length]!, email: d.email ?? `doctor${i + 1}@clinicsy.test` }).where(eq(doctors.id, d.id));
    }

    // Services: descriptions, buffers; the follow-up stays without a price and off the website.
    const svc: Record<string, { description: string; bufferMinutes: number; isPublic?: boolean }> = {
      "فحص عام": { description: "فحص شامل للجلد والشعر والأظافر مع خطة علاج.", bufferMinutes: 5 },
      "استشارة جلدية": { description: "جلسة تشخيص ومتابعة لمشكلة جلدية محددة.", bufferMinutes: 5 },
      "تنظيف بشرة": { description: "تنظيف عميق للبشرة مع تقشير لطيف وترطيب.", bufferMinutes: 10 },
      "جلسة ليزر": { description: "جلسة ليزر لإزالة الشعر أو علاج التصبغات، حسب المنطقة.", bufferMinutes: 15 },
      "مراجعة": { description: "مراجعة قصيرة بعد علاج سابق.", bufferMinutes: 0, isPublic: false },
    };
    for (const s of serviceRows) {
      const x = svc[s.name];
      if (x) await tx.update(services).set({ description: s.description ?? x.description, bufferMinutes: x.bufferMinutes, ...(x.isPublic === false ? { isPublic: false } : {}) }).where(eq(services.id, s.id));
    }
    // Not every doctor provides everything: the general practitioner does no laser, the dermatologist no cleaning.
    const laser = serviceRows.find((s) => s.name === "جلسة ليزر");
    const cleaning = serviceRows.find((s) => s.name === "تنظيف بشرة");
    if (laser && doctorRows[4]) await tx.delete(doctorServices).where(and(eq(doctorServices.doctorId, doctorRows[4].id), eq(doctorServices.serviceId, laser.id)));
    if (cleaning && doctorRows[3]) await tx.delete(doctorServices).where(and(eq(doctorServices.doctorId, doctorRows[3].id), eq(doctorServices.serviceId, cleaning.id)));

    // Roles: the system ones, plus a custom "accountant" role.
    const sys = await tx.select().from(roles).where(isNull(roles.clinicId));
    const role = (key: string) => sys.find((r) => r.key === key)!.id;
    const [acct] = await tx.insert(roles).values({ clinicId, key: "accountant", name: "محاسب", isSystem: false }).returning();
    await tx.insert(rolePermissions).values(["appointments.read", "patients.read", "billing.manage"].map((permissionKey) => ({ roleId: acct!.id, permissionKey })));

    // Staff accounts (password Demo-Password-1).
    const people = [
      { email: "reception@clinicsy.test", fullName: "رهف العمر", role: role("receptionist"), branchIds: [branchRows[0]!.id], doctorId: null, status: "active" as const },
      { email: "admin@clinicsy.test", fullName: "باسل الخطيب", role: role("admin"), branchIds: null, doctorId: null, status: "active" as const },
      { email: "dr.maryam@clinicsy.test", fullName: "مريم سعيد", role: role("doctor"), branchIds: null, doctorId: doctorRows[1]?.id ?? null, status: "active" as const },
      { email: "accounts@clinicsy.test", fullName: "جود سليمان", role: acct!.id, branchIds: null, doctorId: null, status: "active" as const },
      { email: "reception2@clinicsy.test", fullName: "علا مرعي", role: role("receptionist"), branchIds: branchRows[1] ? [branchRows[1].id] : null, doctorId: null, status: "disabled" as const },
    ];
    for (const p of people) {
      const [u] = await tx.insert(users).values({ email: p.email, passwordHash, fullName: p.fullName, locale: "ar", emailVerifiedAt: new Date() }).returning();
      await tx.insert(clinicMemberships).values({ clinicId, userId: u!.id, roleId: p.role, branchIds: p.branchIds, doctorId: p.doctorId, status: p.status });
    }

    // Invitations: one pending, one expired, one accepted.
    const day = 86_400_000;
    const now = Date.now();
    await tx.insert(invitations).values([
      { clinicId, email: "new.reception@example.test", roleId: role("receptionist"), branchIds: branchRows[2] ? [branchRows[2].id] : null, tokenHash: hashToken(`demo-1-${clinicId}`), invitedBy: userId, expiresAt: new Date(now + 5 * day) },
      { clinicId, email: "dr.samer@example.test", roleId: role("doctor"), doctorId: doctorRows[3]?.id ?? null, tokenHash: hashToken(`demo-2-${clinicId}`), invitedBy: userId, expiresAt: new Date(now - 3 * day), createdAt: new Date(now - 10 * day) },
      { clinicId, email: "admin@clinicsy.test", roleId: role("admin"), tokenHash: hashToken(`demo-3-${clinicId}`), invitedBy: userId, expiresAt: new Date(now + 2 * day), acceptedAt: new Date(now - 5 * day), createdAt: new Date(now - 6 * day) },
    ]);

    // Closures: a public holiday at every branch, a short closure at one, a doctor's leave.
    const today = localDate(new Date(), tz);
    const at = (d: string, t = "00:00") => zonedToUtc(d, t, tz);
    const holiday = addDaysISO(today, 12);
    await tx.insert(availabilityExceptions).values([
      ...branchRows.map((b) => ({ clinicId, branchId: b.id, startsAt: at(holiday), endsAt: at(addDaysISO(holiday, 1)), reason: "عطلة رسمية" })),
      ...(branchRows[1] ? [{ clinicId, branchId: branchRows[1].id, startsAt: at(addDaysISO(today, 4), "13:00"), endsAt: at(addDaysISO(today, 4), "17:00"), reason: "صيانة الأجهزة" }] : []),
      ...(doctorRows[1] ? [{ clinicId, branchId: branchRows[0]!.id, doctorId: doctorRows[1].id, startsAt: at(addDaysISO(today, 6)), endsAt: at(addDaysISO(today, 9)), reason: "إجازة" }] : []),
    ]);
    return { staff: people.length, invitations: 3, closures: branchRows.length + 2 };
  });
}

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
