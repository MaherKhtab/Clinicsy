import type { OverviewData, Range } from "./contract";

const DAY = 86_400_000;
type Money = Map<string, number>;
type Sub = OverviewData["subscriptions"][number];

/** أول لحظة من الشهر بتوقيت المنصة، وليس بتوقيت UTC. */
function monthStart(asOf: Date, offset: number, timeZone: string) {
  const format = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
  const parts = (at: Date) => {
    const p = { year: NaN, month: NaN, day: NaN, hour: NaN, minute: NaN };
    for (const x of format.formatToParts(at)) if (x.type in p) p[x.type as keyof typeof p] = Number(x.value);
    return p;
  };
  const now = parts(asOf);
  const wall = Date.UTC(now.year, now.month - 1 + offset, 1);
  const at = parts(new Date(wall));
  const shift = Date.UTC(at.year, at.month - 1, at.day, at.hour, at.minute) - wall;
  return new Date(wall - shift);
}

export function periodStart(asOf: Date, range: Range, timeZone: string) {
  if (range === "12m") return monthStart(asOf, -11, timeZone);
  return new Date(asOf.getTime() - (range === "30d" ? 30 : 90) * DAY);
}

/** نهايات أعمدة المخطط، وآخرها لحظة البيانات نفسها. */
export function bucketEnds(asOf: Date, range: Range, timeZone: string) {
  if (range === "12m") {
    return Array.from({ length: 12 }, (_, i) => (i === 11 ? asOf : new Date(monthStart(asOf, i - 10, timeZone).getTime() - 1)));
  }
  const [count, days] = range === "30d" ? [10, 3] : [9, 10];
  return Array.from({ length: count }, (_, i) => new Date(asOf.getTime() - (count - 1 - i) * days * DAY));
}

/** العملات لا تُجمع معاً أبداً. */
function total(items: { amountCents: number; currency: string }[]): Money {
  const sums: Money = new Map();
  for (const { amountCents, currency } of items) sums.set(currency, (sums.get(currency) ?? 0) + amountCents);
  return sums;
}

const monthly = (s: Sub) => ({ currency: s.currency, amountCents: s.interval === "year" ? s.amountCents / 12 : s.amountCents });
const times = (money: Money, n: number): Money => new Map([...money].map(([c, v]) => [c, v * n]));

export function computeOverview(data: OverviewData, range: Range) {
  const asOf = new Date(data.source.asOf);
  const from = periodStart(asOf, range, data.source.timeZone);
  const inPeriod = (iso: string) => new Date(iso) > from && new Date(iso) <= asOf;
  const withStatus = (...status: Sub["status"][]) => data.subscriptions.filter((s) => status.includes(s.status));

  const createdAt = new Map(data.clinics.map((c) => [c.id, new Date(c.createdAt)]));
  const countAt = (at: Date) => {
    let paid = 0;
    let trial = 0;
    for (const s of data.subscriptions) {
      const created = createdAt.get(s.clinicId);
      if (!created || created > at || (s.endedAt && new Date(s.endedAt) <= at)) continue;
      if (s.paidFrom && new Date(s.paidFrom) <= at) paid++;
      else trial++;
    }
    return { paid, trial };
  };

  const growth = bucketEnds(asOf, range, data.source.timeZone).map((at) => ({ at, ...countAt(at) }));
  const mrr = total(withStatus("active").map(monthly));
  const subByClinic = new Map(data.subscriptions.map((s) => [s.clinicId, s]));
  const events = data.events.filter((e) => inPeriod(e.at)).sort((a, b) => b.at.localeCompare(a.at));
  const countEvents = (kind: (typeof events)[number]["kind"]) => events.filter((e) => e.kind === kind).length;

  return {
    asOf,
    from,
    clinics: {
      total: data.clinics.length,
      active: withStatus("active").length,
      // incomplete = بانتظار أول دفعة (مثل التجربة)، unpaid = توقفت محاولات الدفع (متأخر).
      trial: withStatus("trialing", "incomplete").length,
      late: withStatus("past_due", "unpaid").length,
      ended: withStatus("canceled").length,
    },
    revenue: {
      mrr,
      arr: times(mrr, 12),
      unconfirmed: total(withStatus("past_due", "unpaid").map(monthly)),
      refunded: total(data.refunds.filter((r) => inPeriod(r.refundedAt))),
    },
    growth,
    growthChange: countAt(asOf).paid - countAt(from).paid,
    plans: data.plans.map((plan) => {
      const subs = data.subscriptions.filter((s) => s.planId === plan.id && s.status !== "canceled");
      const trial = subs.filter((s) => s.status === "trialing" || s.status === "incomplete").length;
      return { ...plan, total: subs.length, paid: subs.length - trial, trial };
    }),
    activity: {
      counts: { signup: countEvents("signup"), publish: countEvents("publish"), renewal: countEvents("renewal"), cancel: countEvents("cancel") },
      latest: events.slice(0, 6),
    },
    latestClinics: [...data.clinics]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map((c) => ({ ...c, subscription: subByClinic.get(c.id) })),
    invoices: [...data.invoices].sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
  };
}

export type Overview = ReturnType<typeof computeOverview>;
export type { Money };
