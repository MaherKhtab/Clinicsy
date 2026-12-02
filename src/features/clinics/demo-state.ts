import { planLimits } from "@/features/billing/limits";
import { planSpecs } from "@/features/billing/plans";
import { createPlatform, identity, personNumber } from "@/features/platform/seed";
import { appendAudit, type AuditEntry } from "@/lib/audit-chain";
import { must } from "@/lib/utils";
import type { OverviewData } from "@/features/overview/contract";
import type { PaidInvoice, Profile, State, Ticket } from "./contract";

const specialtyOf = ["dental", "general", "dermatology", "ophthalmology", "general", "general", "physio", "pediatrics", "ophthalmology", "dental", "general", "general", "orthopedics", "dermatology", "general", "dental", "gynecology", "general", "general", "ent", "general", "dermatology", "general", "general", "dental", "ophthalmology", "physio"] as const;

function profile(data: OverviewData, i: number): Profile {
  const clinic = must(data.clinics[i], "clinic");
  const sub = data.subscriptions.find((s) => s.clinicId === clinic.id);
  // خطة بلا حدود معروفة (مثل basic المتوقفة) تأخذ حدود starter بدل أن تكسر الصفحة.
  const limits = planLimits[sub?.planId ?? "starter"] ?? planLimits.starter;
  const published = data.events.some((e) => e.clinicId === clinic.id && e.kind === "publish");
  const host = `clinic-${1001 + i}.example`;
  const events = data.events.filter((e) => e.clinicId === clinic.id).map((e) => e.at).sort();
  const at = (n: number) => new Date(Date.parse(data.source.asOf) - n * 3_600_000).toISOString();
  return {
    id: clinic.id,
    code: `CLN-${1001 + i}`,
    specialty: specialtyOf[i] ?? "general",
    email: `verwaltung@${host}`,
    locale: /[؀-ۿ]/.test(clinic.name) ? "ar" : "de",
    timeZone: "Europe/Berlin",
    account: clinic.id === "c5" ? "closed" : clinic.id === "c15" ? "suspended" : "active",
    site: published ? "published" : "draft",
    domain: published && limits.customDomain ? { host, status: clinic.id === "c10" ? "pending" : clinic.id === "c18" ? "failed" : "verified" } : null,
    lastActivity: sub?.endedAt ?? (events.at(-1)! > at((i * 37) % 400) ? events.at(-1)! : at((i * 37) % 400)),
    staff: [
      { role: "owner", status: "active" },
      ...(sub?.paidFrom ? ([{ role: "doctor", status: "active" }, { role: "receptionist", status: i % 4 ? "active" : "disabled" }] as const) : []),
    ].map((s, n) => {
      const { id: personId, name, email } = identity(personNumber(i, s.role as "owner" | "doctor" | "receptionist"));
      return { ...s, id: `${clinic.id}-u${n}`, personId, name, email, lastSeen: s.status === "disabled" ? null : at(((i + 1) * (n + 2) * 11) % 300) } as Profile["staff"][number];
    }),
    usage: {
      storageMb: Math.round(limits.storageMb * (sub?.paidFrom ? ((i * 29) % 90) / 100 + 0.05 : 0.01)),
      storageLimitMb: limits.storageMb,
      doctors: sub?.paidFrom ? Math.min(limits.doctors, 1 + (i % 4)) : 1,
      branches: sub?.planId === "multi_location" ? 2 : 1,
    },
  };
}

/** كل دفعة أولى وكل تجديد في بيانات النظرة العامة يقابله إيصال واحد. */
function paidInvoices(data: OverviewData): PaidInvoice[] {
  const subs = new Map(data.subscriptions.map((s) => [s.clinicId, s]));
  const paid = data.subscriptions.filter((s) => s.paidFrom).map((s) => ({ clinicId: s.clinicId, at: s.paidFrom! }));
  return [...paid, ...data.events.filter((e) => e.kind === "renewal")]
    .sort((a, b) => a.at.localeCompare(b.at))
    .map(({ clinicId, at }, n) => {
      const { amountCents, currency } = subs.get(clinicId)!;
      return { id: `p${n + 1}`, number: `CL-P-${String(n + 1).padStart(4, "0")}`, clinicId, amountCents, currency, paidAt: at };
    });
}

const ticketMeta: Pick<Ticket, "priority" | "status" | "openedAt">[] = [
  { priority: "high", status: "open", openedAt: "2026-11-28T10:20:00Z" },
  { priority: "high", status: "open", openedAt: "2026-11-29T07:45:00Z" },
  { priority: "normal", status: "waiting", openedAt: "2026-11-24T13:10:00Z" },
];

export function createDemoState(source: OverviewData): State {
  const overview = structuredClone(source);
  const profiles = Object.fromEntries(overview.clinics.map((c, i) => [c.id, profile(overview, i)]));
  // تذكرة زائدة عن ticketMeta كانت تبقى بلا حالة ولا أولوية.
  const tickets: Ticket[] = overview.tickets.map((t, i) => ({ ...t, ...(ticketMeta[i] ?? { priority: "normal", status: "open", openedAt: overview.source.asOf }) }));
  const audit: AuditEntry[] = [];
  if (overview.clinics.length) {
    appendAudit(audit, { clinicId: "c5", kind: "close", actor: "Clinicsy Admin", reason: "أغلقت العيادة أبوابها بعد إلغاء الاشتراك", at: "2026-04-28T08:00:00Z" });
    appendAudit(audit, { clinicId: "c15", kind: "suspend", actor: "Clinicsy Admin", reason: "فاتورتان متأخرتان بلا رد على المراسلات", at: "2026-11-20T09:30:00Z" });
  }
  return {
    overview, profiles, tickets, audit,
    paidInvoices: paidInvoices(overview),
    plans: structuredClone(planSpecs),
    platform: createPlatform(Object.values(profiles), tickets, overview.source.asOf),
  };
}
