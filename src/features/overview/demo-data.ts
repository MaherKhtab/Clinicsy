import type { OverviewData } from "./contract";

/** بيانات تجريبية مختلقة. أسعار الخطط وحدها مأخوذة من migration المشروع (49 و99 و199 يورو شهرياً). */
type Row = [name: string, city: string, created: string, plan: "s" | "p" | "m", paid: string | null, ended?: string | null, flag?: "late" | "year"];

const day = (d: string) => `${d}T09:00:00Z`;
const plans = { s: ["starter", 4900], p: ["professional", 9900], m: ["multi_location", 19900] } as const;

const rows: Row[] = [
  ["Zahnarztpraxis Lindenhof", "Berlin", "2025-06-03", "p", "2025-06-17"],
  ["عيادة الياسمين", "Köln", "2025-07-11", "s", "2025-07-25"],
  ["Hautzentrum Elbe", "Hamburg", "2025-08-02", "m", "2025-08-16", null, "year"],
  ["Augenpraxis Morgen", "Leipzig", "2025-09-14", "p", "2025-09-28"],
  ["Praxis am Stadtpark", "Nürnberg", "2025-10-05", "s", "2025-10-19", "2026-04-19"],
  ["عيادة الشفاء", "Berlin", "2025-11-08", "p", "2025-11-22"],
  ["Physio Nordlicht", "Kiel", "2025-12-09", "s", "2025-12-23"],
  ["Kinderarztpraxis Sonnenweg", "Bonn", "2026-01-13", "p", "2026-01-27"],
  ["عيادة النور للعيون", "Essen", "2026-02-04", "p", "2026-02-18", null, "late"],
  ["Dental Rheinblick", "Düsseldorf", "2026-02-20", "m", "2026-03-06"],
  ["Praxis Dr. Halim", "Bremen", "2026-03-17", "s", "2026-03-31"],
  ["عيادة المدينة", "Dortmund", "2026-04-08", "s", "2026-04-22", "2026-09-22"],
  ["Orthopädie Westend", "Frankfurt", "2026-05-12", "m", "2026-05-26"],
  ["Hautarztpraxis Seeufer", "Konstanz", "2026-06-02", "p", "2026-06-16"],
  ["عيادة الأمل", "Mannheim", "2026-06-25", "s", "2026-07-09", null, "late"],
  ["Zahnärzte am Markt", "Erfurt", "2026-07-15", "p", "2026-07-29"],
  ["Frauenarztpraxis Birke", "München", "2026-08-06", "p", "2026-08-20", null, "year"],
  ["عيادة الرازي", "Stuttgart", "2026-08-28", "s", "2026-09-11"],
  ["Praxis Alte Mühle", "Freiburg", "2026-09-16", "p", "2026-09-30"],
  ["HNO Praxis Hafen", "Rostock", "2026-10-02", "s", "2026-10-16"],
  ["عيادة ابن سينا", "Hannover", "2026-10-21", "p", "2026-11-04"],
  ["Dermatologie Schillerplatz", "Dresden", "2026-11-03", "m", "2026-11-17"],
  ["Praxis Dr. Vogel", "Ulm", "2026-11-09", "s", null, "2026-11-23"],
  ["عيادة الحياة", "Bochum", "2026-11-18", "p", null],
  ["Zahnarztpraxis Brunnen", "Augsburg", "2026-11-21", "s", null],
  ["Augenzentrum Hanse", "Lübeck", "2026-11-25", "p", null],
  ["Physiotherapie Waldrand", "Kassel", "2026-11-28", "s", null],
];

const clinicId = (i: number) => `c${i + 1}`;

export const demoData: OverviewData = {
  source: { kind: "demo", asOf: "2026-11-29T15:00:00Z", timeZone: "Europe/Berlin" },
  plans: [
    { id: "starter", name: "Starter" },
    { id: "professional", name: "Professional" },
    { id: "multi_location", name: "Multi-location" },
  ],
  clinics: rows.map(([name, city, created], i) => ({ id: clinicId(i), name, city, createdAt: day(created) })),
  subscriptions: rows.map(([, , , plan, paid, ended, flag], i) => ({
    id: `s${i + 1}`,
    clinicId: clinicId(i),
    planId: plans[plan][0],
    status: ended ? "canceled" : !paid ? "trialing" : flag === "late" ? "past_due" : "active",
    interval: flag === "year" ? "year" : "month",
    amountCents: plans[plan][1] * (flag === "year" ? 12 : 1),
    currency: "EUR",
    paidFrom: paid ? day(paid) : null,
    endedAt: ended ? day(ended) : null,
  })),
  invoices: [
    { id: "i1", number: "CL-2026-0412", clinicId: "c9", amountCents: 9900, currency: "EUR", dueAt: day("2026-11-18"), issue: "failed" },
    { id: "i2", number: "CL-2026-0398", clinicId: "c15", amountCents: 4900, currency: "EUR", dueAt: day("2026-11-09"), issue: "overdue" },
    { id: "i3", number: "CL-2026-0361", clinicId: "c15", amountCents: 4900, currency: "EUR", dueAt: day("2026-10-09"), issue: "overdue" },
  ],
  refunds: [
    { id: "r1", amountCents: 4900, currency: "EUR", refundedAt: day("2026-11-12") },
    { id: "r2", amountCents: 9900, currency: "EUR", refundedAt: day("2026-09-24") },
    { id: "r3", amountCents: 4900, currency: "EUR", refundedAt: day("2026-04-21") },
  ],
  events: rows.flatMap(([, , created, , paid, ended, flag], i) => {
    const clinic = clinicId(i);
    const list: OverviewData["events"] = [{ id: `${clinic}-signup`, clinicId: clinic, kind: "signup", at: day(created) }];
    if (paid) {
      list.push({ id: `${clinic}-publish`, clinicId: clinic, kind: "publish", at: `${paid}T07:30:00Z` });
      const end = ended ? day(ended) : flag === "late" ? day("2026-10-01") : day("2026-11-29");
      const step = flag === "year" ? 12 : 1;
      for (let n = step; ; n += step) {
        const at = new Date(`${paid}T10:15:00Z`);
        at.setUTCMonth(at.getUTCMonth() + n);
        if (at.toISOString() >= end) break;
        list.push({ id: `${clinic}-renewal-${n}`, clinicId: clinic, kind: "renewal", at: at.toISOString() });
      }
    }
    if (ended) list.push({ id: `${clinic}-cancel`, clinicId: clinic, kind: "cancel", at: day(ended) });
    return list;
  }),
  alerts: [
    { id: "a1", kind: "jobs_failed", count: 14, since: "2026-11-29T06:20:00Z" },
    { id: "a2", kind: "error_rate", percent: 2.4, usualPercent: 0.3, since: "2026-11-29T13:05:00Z" },
  ],
  tickets: [
    { id: "t1", subject: "Domain wird nicht verbunden", clinicId: "c10" },
    { id: "t2", subject: "لا تصل رسائل تأكيد الحجز", clinicId: "c18" },
    { id: "t3", subject: "Invoice shows the old address", clinicId: "c13" },
  ],
};

export const emptyData: OverviewData = {
  ...demoData,
  clinics: [], subscriptions: [], invoices: [], refunds: [], events: [], alerts: [], tickets: [],
};
