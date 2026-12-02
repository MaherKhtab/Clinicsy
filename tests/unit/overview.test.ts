import { describe, expect, it } from "vitest";
import { overviewSchema, ranges } from "@/features/overview/contract";
import { demoData, emptyData } from "@/features/overview/demo-data";
import { createFormat } from "@/features/overview/format";
import { bucketEnds, computeOverview } from "@/features/overview/metrics";

describe("overview metrics", () => {
  it("demo and empty data satisfy the contract", () => {
    expect(() => overviewSchema.parse(demoData)).not.toThrow();
    expect(() => overviewSchema.parse(emptyData)).not.toThrow();
  });

  it("statuses add up to the total", () => {
    const { clinics: c } = computeOverview(demoData, "30d");
    expect(c.active + c.trial + c.late + c.ended).toBe(c.total);
  });

  it.each(ranges)("last %s bar agrees with today's indicators", (range) => {
    const o = computeOverview(demoData, range);
    expect(o.growth.at(-1)).toMatchObject({ paid: o.clinics.active + o.clinics.late, trial: o.clinics.trial });
    expect(o.plans.reduce((n, p) => n + p.total, 0)).toBe(o.clinics.total - o.clinics.ended);
  });

  it("spreads yearly prices, leaves late ones out of MRR, and never mixes currencies", () => {
    const sub = demoData.subscriptions[0]!;
    const o = computeOverview(
      {
        ...demoData,
        subscriptions: [
          { ...sub, status: "active", interval: "month", amountCents: 1000, currency: "EUR" },
          { ...sub, status: "active", interval: "year", amountCents: 12000, currency: "EUR" },
          { ...sub, status: "active", interval: "month", amountCents: 700, currency: "USD" },
          { ...sub, status: "past_due", interval: "month", amountCents: 500, currency: "EUR" },
        ],
      },
      "30d",
    );
    expect([...o.revenue.mrr]).toEqual([["EUR", 2000], ["USD", 700]]);
    expect([...o.revenue.arr]).toEqual([["EUR", 24000], ["USD", 8400]]);
    expect([...o.revenue.unconfirmed]).toEqual([["EUR", 500]]);
  });

  it("accepts every backend subscription status (incomplete, unpaid) and counts them", () => {
    const sub = demoData.subscriptions[0]!;
    const data = {
      ...demoData,
      subscriptions: [
        { ...sub, id: "x1", status: "incomplete" as const, paidFrom: null, endedAt: null },
        { ...sub, id: "x2", status: "unpaid" as const, interval: "month" as const, amountCents: 900, currency: "EUR" },
      ],
    };
    expect(() => overviewSchema.parse(data)).not.toThrow();
    const o = computeOverview(data, "30d");
    expect(o.clinics).toMatchObject({ trial: 1, late: 1, active: 0, ended: 0 });
    expect([...o.revenue.unconfirmed]).toEqual([["EUR", 900]]);
  });

  it("limits refunds to the chosen period", () => {
    const refunded = (r: (typeof ranges)[number]) => computeOverview(demoData, r).revenue.refunded.get("EUR");
    expect([refunded("30d"), refunded("90d"), refunded("12m")]).toEqual([4900, 14800, 19700]);
  });

  it("covers twelve calendar months", () => {
    const { growth } = computeOverview(demoData, "12m");
    const label = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit" });
    expect(growth.map((g) => label.format(g.at))).toEqual([
      "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11",
    ]);
  });

  it("starts each month at local midnight across the clock change", () => {
    const ends = bucketEnds(new Date(demoData.source.asOf), "12m", "Europe/Berlin").map((d) => d.toISOString());
    expect(ends[2]).toBe("2026-02-28T22:59:59.999Z");
    expect(ends[3]).toBe("2026-03-31T21:59:59.999Z");
    expect(ends[10]).toBe("2026-10-31T22:59:59.999Z");
  });

  it("uses Latin digits in Arabic", () => {
    expect(createFormat("ar", "Europe/Berlin").money(123450, "EUR")).toMatch(/1,234\.50/);
  });
});
