import type { State } from "@/features/clinics/contract";

const DAY = 86_400_000;
const TRIAL_DAYS = 14; // كما في bootstrap_trial_subscription في المشروع

export const subscriptionPayments = ["paid", "awaiting", "late", "none"] as const;
export const invoiceStatuses = ["paid", "awaiting", "overdue", "failed", "refunded"] as const;
export const paymentStates = ["confirmed", "awaiting", "failed"] as const;

export type Tax = { treatment: "standard" | "reverse_charge" | "undetermined"; rate: number | null; netCents: number; taxCents: number | null };
export type Payment = {
  id: string;
  invoiceId: string;
  clinicId: string;
  amountCents: number;
  currency: string;
  at: string;
  /** returned: عاد العميل من صفحة الدفع. لا تثبت الدفع وحدها. */
  outcome: "succeeded" | "returned" | "failed";
  reason: "card_declined" | "insufficient_funds" | null;
  reference: string;
  /** إشعار المزود بعد تحقق السيرفر من توقيعه. */
  event: { id: string; verifiedAt: string } | null;
};
export type Refund = { id: string; amountCents: number; currency: string; at: string; reference: string };
export type InvoiceEvent = { kind: "issued" | "attempt_failed" | "returned" | "confirmed" | "refunded"; at: string };
export type Invoice = {
  id: string;
  number: string;
  clinicId: string;
  subscriptionId: string | null;
  totalCents: number;
  currency: string;
  tax: Tax;
  issuedAt: string;
  dueAt: string;
  status: (typeof invoiceStatuses)[number];
  reference: string | null;
  fileUrl: string | null;
  payments: Payment[];
  refunds: Refund[];
  events: InvoiceEvent[];
};
export type Subscription = {
  id: string;
  clinicId: string;
  clinicName: string;
  clinicCode: string;
  planId: string;
  planName: string;
  status: State["overview"]["subscriptions"][number]["status"];
  interval: "month" | "year";
  amountCents: number;
  currency: string;
  startedAt: string;
  endsAt: string;
  ended: boolean;
  trial: { from: string; to: string };
  payment: (typeof subscriptionPayments)[number];
  canceledBy: { actor: string; reason: string | null } | null;
  planChanges: { from: string; to: string; at: string }[];
  failedAttempts: Payment[];
  invoices: Invoice[];
};

export const paymentState = (p: Pick<Payment, "outcome" | "event">): (typeof paymentStates)[number] =>
  p.outcome === "failed" ? "failed" : p.outcome === "succeeded" && p.event ? "confirmed" : "awaiting";

/** القاعدة الوحيدة التي تسمح بتفعيل اشتراك: إشعار موثوق من المزود، وليس عودة المستخدم من صفحة الدفع. */
export const canActivate = (p: Pick<Payment, "outcome" | "event">) => paymentState(p) === "confirmed";

const plus = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString();

/** يحافظ على آخر يوم في الشهر: 31 يناير + شهر = 28 فبراير. */
export function addMonths(iso: string, months: number) {
  const d = new Date(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString();
}

/** نسبة تجريبية. المعاملة الضريبية الفعلية تأتي من السيرفر حسب الحالة القانونية لكل عميل. */
function standardTax(totalCents: number): Tax {
  const netCents = Math.round(totalCents / 1.19);
  return { treatment: "standard", rate: 19, netCents, taxCents: totalCents - netCents };
}

const demoPlanChanges: Record<string, Subscription["planChanges"]> = {
  s10: [{ from: "professional", to: "multi_location", at: "2026-03-01T11:20:00Z" }],
  s17: [{ from: "starter", to: "professional", at: "2026-08-12T08:40:00Z" }],
};
const demoReturned = { clinicId: "c24", invoiceId: "i4", number: "CL-2026-0420", at: "2026-11-29T14:32:00Z" };

export function buildBilling(state: State) {
  const { overview } = state;
  const { asOf } = overview.source;
  const subOf = new Map(overview.subscriptions.map((s) => [s.clinicId, s]));
  const base = (clinicId: string, totalCents: number) => ({
    clinicId, totalCents, subscriptionId: subOf.get(clinicId)?.id ?? null, tax: standardTax(totalCents), fileUrl: null, refunds: [] as Refund[],
  });

  const invoices: Invoice[] = state.paidInvoices.map((p) => {
    const payment: Payment = {
      id: `pay-${p.id}`, invoiceId: p.id, clinicId: p.clinicId, amountCents: p.amountCents, currency: p.currency, at: p.paidAt,
      outcome: "succeeded", reason: null, reference: `pi_demo_${p.id}`, event: { id: `evt_demo_${p.id}`, verifiedAt: new Date(Date.parse(p.paidAt) + 4000).toISOString() },
    };
    return {
      ...base(p.clinicId, p.amountCents), id: p.id, number: p.number, currency: p.currency, issuedAt: p.paidAt, dueAt: plus(p.paidAt, 14), status: "paid", reference: payment.reference, payments: [payment],
      events: [{ kind: "issued", at: p.paidAt }, { kind: "confirmed", at: payment.event!.verifiedAt }],
    };
  });

  for (const i of overview.invoices) {
    const payments = (i.issue === "failed" ? [0, 3, 7] : [0]).map((days, n): Payment => ({
      id: `pay-${i.id}-${n + 1}`, invoiceId: i.id, clinicId: i.clinicId, amountCents: i.amountCents, currency: i.currency, at: plus(i.dueAt, days),
      outcome: "failed", reason: n === 1 ? "insufficient_funds" : "card_declined", reference: `pi_demo_${i.id}_${n + 1}`, event: { id: `evt_demo_${i.id}_${n + 1}`, verifiedAt: plus(i.dueAt, days) },
    }));
    const issuedAt = plus(i.dueAt, -14);
    invoices.push({
      ...base(i.clinicId, i.amountCents), id: i.id, number: i.number, currency: i.currency, issuedAt, dueAt: i.dueAt, status: i.issue, reference: payments.at(-1)!.reference, payments,
      events: [{ kind: "issued", at: issuedAt }, ...payments.map((p) => ({ kind: "attempt_failed" as const, at: p.at }))],
    });
  }

  const waiting = subOf.get(demoReturned.clinicId);
  if (overview.source.kind === "demo" && waiting?.status === "trialing") {
    const { invoiceId: id, clinicId, number, at } = demoReturned;
    const { amountCents, currency } = waiting;
    const payment: Payment = { id: `pay-${id}`, invoiceId: id, clinicId, amountCents, currency, at, outcome: "returned", reason: null, reference: `pi_demo_${id}`, event: null };
    invoices.push({
      ...base(clinicId, amountCents), tax: { treatment: "undetermined", rate: null, netCents: amountCents, taxCents: null },
      id, number, currency, issuedAt: at, dueAt: plus(at, 14), status: "awaiting", reference: payment.reference, payments: [payment],
      events: [{ kind: "issued", at }, { kind: "returned", at }],
    });
  }

  // كل استرداد يُنسب إلى أحدث فاتورة مدفوعة قبله بالمبلغ والعملة نفسيهما.
  for (const r of [...overview.refunds].sort((a, b) => a.refundedAt.localeCompare(b.refundedAt))) {
    const target = invoices
      .filter((i) => i.status === "paid" && i.totalCents === r.amountCents && i.currency === r.currency && i.issuedAt <= r.refundedAt)
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))[0];
    if (!target) continue;
    target.status = "refunded";
    target.refunds.push({ id: r.id, amountCents: r.amountCents, currency: r.currency, at: r.refundedAt, reference: `re_demo_${r.id}` });
    target.events.push({ kind: "refunded", at: r.refundedAt });
  }
  invoices.sort((a, b) => b.issuedAt.localeCompare(a.issuedAt) || b.number.localeCompare(a.number));

  const clinics = new Map(overview.clinics.map((c) => [c.id, c]));
  const planName = (id: string) => overview.plans.find((p) => p.id === id)?.name ?? id;
  const subscriptions = overview.subscriptions.flatMap((s): Subscription[] => {
    const clinic = clinics.get(s.clinicId);
    if (!clinic) return [];
    const own = invoices.filter((i) => i.clinicId === s.clinicId);
    const trial = { from: clinic.createdAt, to: plus(clinic.createdAt, TRIAL_DAYS) };
    const step = s.interval === "year" ? 12 : 1;
    const until = s.status === "past_due" || s.status === "unpaid" ?(state.paidInvoices.filter((p) => p.clinicId === s.clinicId).at(-1)?.paidAt ?? s.paidFrom ?? asOf) : asOf;
    let end = s.endedAt ?? trial.to;
    if (!s.endedAt && s.paidFrom) for (let n = step; ; n += step) if ((end = addMonths(s.paidFrom, n)).slice(0, 10) > until.slice(0, 10)) break;
    const cancel = state.audit.findLast((a) => a.clinicId === s.clinicId && a.kind === "cancel_subscription");
    return [{
      id: s.id, clinicId: s.clinicId, clinicName: clinic.name, clinicCode: state.profiles[s.clinicId]?.code ?? "", planId: s.planId, planName: planName(s.planId),
      status: s.status, interval: s.interval, amountCents: s.amountCents, currency: s.currency,
      startedAt: s.paidFrom ?? clinic.createdAt, endsAt: end, ended: Boolean(s.endedAt), trial,
      payment: s.status === "past_due" || s.status === "unpaid" ? "late" : own.some((i) => i.status === "awaiting") ? "awaiting" : s.paidFrom ? "paid" : "none",
      canceledBy: cancel ? { actor: cancel.actor, reason: cancel.reason } : null,
      planChanges: (demoPlanChanges[s.id] ?? []).map((c) => ({ ...c, from: planName(c.from), to: planName(c.to) })),
      failedAttempts: own.flatMap((i) => i.payments).filter((p) => paymentState(p) === "failed").sort((a, b) => b.at.localeCompare(a.at)),
      invoices: own,
    }];
  });

  const payments = invoices.flatMap((i) => i.payments).sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));
  return { subscriptions, invoices, payments };
}

export type Billing = ReturnType<typeof buildBilling>;
