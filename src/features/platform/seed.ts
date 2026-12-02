import type { Profile, Ticket } from "@/features/clinics/contract";
import { must } from "@/lib/utils";
import type { Login, Person, Platform, Recovery, Session, Template } from "./contract";

const first = ["Lina", "Jonas", "Sara", "Mara", "Omar", "Felix", "Rana", "Clara", "Yusuf", "Nora", "Emil", "Huda"];
const last = ["Haddad", "Weber", "Nassar", "Vogt", "Khalil", "Brandt", "Aziz", "Winter", "Saleh", "Krüger", "Darwish", "Lang"];
const ascii = (s: string) => s.toLowerCase().replace(/ü/g, "ue");

/** من يعمل أين: مالك واحد لعيادتين، وأطباء يعملون في أكثر من عيادة. */
export function personNumber(clinic: number, role: "owner" | "doctor" | "receptionist") {
  return role === "owner" ? (clinic === 1 ? 0 : clinic) : role === "doctor" ? 40 + (clinic % 9) : 60 + clinic;
}
export function identity(n: number) {
  const name = `${first[n % 12]} ${last[(n * 5 + Math.floor(n / 12)) % 12]}`;
  return { id: `u${n}`, name, email: `${ascii(name).replace(" ", ".")}@people.example` };
}

const devices = ["Chrome, Windows", "Safari, iPhone", "Firefox, Linux", "Edge, Windows", "Chrome, Android"];
const HOUR = 3_600_000;

export function createPlatform(profiles: Profile[], tickets: Ticket[], asOf: string): Platform {
  const ago = (hours: number) => new Date(Date.parse(asOf) - hours * HOUR).toISOString();
  const staffIds = [...new Set(profiles.flatMap((p) => p.staff.map((s) => s.personId)))];
  const admins: Person[] = [
    { id: "a1", name: "Demo Owner", email: "owner@clinicsy.example", verifiedAt: ago(9000), locked: false, mfa: true, createdAt: ago(9100) },
    { id: "a2", name: "Amal Support", email: "amal@clinicsy.example", verifiedAt: ago(6000), locked: false, mfa: true, createdAt: ago(6100) },
    { id: "a3", name: "Peter Audit", email: "peter@clinicsy.example", verifiedAt: ago(5000), locked: false, mfa: false, createdAt: ago(5100) },
  ];
  const persons: Person[] = [
    ...admins,
    ...staffIds.map((id) => {
      const n = Number(id.slice(1));
      const created = ago(2600 - n * 20);
      return { ...identity(n), verifiedAt: n % 11 === 7 ? null : created, locked: n === 65, mfa: n % 4 === 0, createdAt: created };
    }),
  ];
  const sessions: Session[] = persons.flatMap((p, i) =>
    p.locked || !p.verifiedAt ? [] : Array.from({ length: p.id === "a1" ? 2 : i % 3 }, (_, k) => ({
      id: `se-${p.id}-${k + 1}`, personId: p.id, device: must(devices[(i + k) % devices.length]), createdAt: ago(3 + i + k * 30), expiresAt: ago(-(720 - i - k * 30)), current: p.id === "a1" && k === 0,
    })),
  );
  const logins: Login[] = persons.flatMap((p, i) => {
    const own: Login[] = p.locked
      ? [1, 2, 3].map((k) => ({ id: `lo-${p.id}-${k}`, personId: p.id, kind: "failed" as const, at: ago(20 + k * 0.1) }))
      : sessions.filter((s) => s.personId === p.id).map((s, k) => ({ id: `lo-${p.id}-${k + 1}`, personId: p.id, kind: k ? ("new_device" as const) : ("signed_in" as const), at: s.createdAt }));
    if (p.mfa) own.push({ id: `lo-${p.id}-m`, personId: p.id, kind: "mfa_on", at: new Date(Date.parse(p.createdAt) + HOUR).toISOString() });
    if (i % 7 === 4) own.push({ id: `lo-${p.id}-p`, personId: p.id, kind: "password_changed", at: ago(200 + i) });
    return own;
  });
  // مع ثلاثة أو أربعة موظفين كان staffIds[4] غير موجود فيُنشأ طلب استرداد بلا شخص.
  const recoveries: Recovery[] = staffIds.length < 3 ? [] : ([
    { id: "r1", n: 0, at: ago(0.4), expiresAt: new Date(Math.max(Date.parse(asOf), Date.now()) + HOUR).toISOString(), status: "pending" },
    { id: "r2", n: 2, at: ago(30), expiresAt: ago(29), status: "used" },
    { id: "r3", n: 4, at: ago(80), expiresAt: ago(79), status: "pending" },
  ] as const).flatMap(({ n, ...r }) => {
    const personId = staffIds[n];
    return personId ? [{ ...r, personId }] : [];
  });
  const template = (id: string, name: string, primary: string, background: string, sections: Template["sections"], status: Template["status"], version: number): Template => ({
    id, name, primary, background, ink: "#1D3557", sections, image: null, status, version,
    history: Array.from({ length: version }, (_, k) => ({ version: version - k, at: ago(400 + k * 1400), actor: "Demo Owner" })),
  });
  return {
    persons, sessions, logins, recoveries,
    roles: [{ personId: "a1", role: "owner" }, { personId: "a2", role: "support" }, { personId: "a3", role: "auditor" }],
    templates: [
      template("t-klar", "Klar", "#0077B6", "#F4FBF9", ["hero", "services", "doctors", "hours", "booking", "contact"], "published", 3),
      template("t-linde", "Linde", "#2A9D8F", "#FFFFFF", ["hero", "about", "doctors", "testimonials", "booking", "contact"], "published", 2),
      template("t-hafen", "Hafen", "#1D3557", "#CAF0F8", ["hero", "booking", "services", "faq", "contact"], "draft", 1),
      template("t-atrium", "Atrium", "#457B9D", "#FFFFFF", ["hero", "about", "services", "contact"], "archived", 1),
    ],
    flags: [
      { id: "new_editor", enabled: true, percent: 25, plans: ["professional", "multi_location"], updatedAt: ago(120) },
      { id: "waitlist", enabled: false, percent: 0, plans: ["multi_location"], updatedAt: ago(700) },
      { id: "calendar_v2", enabled: true, percent: 100, plans: ["starter", "professional", "multi_location"], updatedAt: ago(1500) },
    ],
    replies: [
      { id: "q1", name: "Domain prüfen", locale: "de", body: "Guten Tag,\nbitte prüfen Sie die DNS-Einträge bei Ihrem Domain-Anbieter und starten Sie die Prüfung danach erneut.", archived: false },
      { id: "q2", name: "رسائل التأكيد", locale: "ar", body: "مرحبًا،\nراجعنا إعدادات الإشعارات في عيادتكم. يرجى التأكد من صحة بريد المرسل ثم إرسال رسالة تجريبية.", archived: false },
      { id: "q3", name: "Invoice address", locale: "en", body: "Hello,\nwe have noted the new billing address. It will appear on your next invoice.", archived: false },
    ],
    messages: Object.fromEntries(tickets.map((t) => [t.id, [{ id: `${t.id}-m1`, from: "clinic" as const, author: "", body: t.subject, at: t.openedAt }]])),
    assignees: tickets.some((t) => t.id === "t3") ? { t3: "a2" } : {},
    acks: {},
    settings: {
      notifications: { senderName: "Clinicsy", replyTo: "support@clinicsy.example", events: ["payment_failed", "ticket_new", "job_failed"] },
      regional: { defaultLocale: "de", locales: ["ar", "en", "de"], timeZone: "Europe/Berlin" },
      maintenance: { enabled: false, ar: "نجري صيانة قصيرة ونعود قريبًا.", en: "We are doing short maintenance and will be back soon.", de: "Wir führen eine kurze Wartung durch und sind bald zurück." },
      retention: { auditDays: 1095, loginDays: 180, ticketDays: 730 },
      backup: { frequency: "daily", hour: 2, keep: 30 },
    },
    keys: [
      { id: "payments", last4: "41f9", rotatedAt: ago(2200), usedAt: ago(2), enabled: true, rotationRequested: null },
      { id: "email", last4: "c07a", rotatedAt: ago(900), usedAt: ago(1), enabled: true, rotationRequested: null },
      { id: "storage", last4: "9be2", rotatedAt: ago(5200), usedAt: ago(5), enabled: true, rotationRequested: null },
    ],
    backups: [0, 1, 2, 3].map((k) => ({ id: `BK-${204 - k}`, at: ago(14 + k * 24), sizeMb: 1840 - k * 11, ok: k !== 2 })),
    restores: [],
  };
}
