import { z } from "zod";

/** شكل البيانات المطلوب من السيرفر. المبالغ بالسنت، والحقول قريبة من جداول plans وsubscriptions وinvoices. */
const id = z.string().min(1);
const date = z.iso.datetime();
const money = { amountCents: z.number().int().nonnegative(), currency: z.string().length(3) };

/** مطابقة لقيد subscriptions.status في db/migrations/0001_schema.sql (حالات Stripe الست). */
export const subscriptionStatuses = ["active", "trialing", "past_due", "canceled", "incomplete", "unpaid"] as const;
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];

export const overviewSchema = z.object({
  source: z.object({ kind: z.enum(["demo", "live"]), asOf: date, timeZone: z.string() }),
  plans: z.array(z.object({ id, name: z.string() })),
  clinics: z.array(z.object({ id, name: z.string(), city: z.string(), createdAt: date })),
  subscriptions: z.array(
    z.object({
      id,
      clinicId: id,
      planId: id,
      status: z.enum(subscriptionStatuses),
      interval: z.enum(["month", "year"]),
      ...money,
      /** أول دفعة ناجحة */
      paidFrom: date.nullable(),
      endedAt: date.nullable(),
    }),
  ),
  invoices: z.array(z.object({ id, number: z.string(), clinicId: id, ...money, dueAt: date, issue: z.enum(["failed", "overdue"]) })),
  refunds: z.array(z.object({ id, ...money, refundedAt: date })),
  events: z.array(z.object({ id, clinicId: id, kind: z.enum(["signup", "publish", "renewal", "cancel"]), at: date })),
  alerts: z.array(
    z.discriminatedUnion("kind", [
      z.object({ id, kind: z.literal("jobs_failed"), count: z.number().int().positive(), since: date }),
      z.object({ id, kind: z.literal("error_rate"), percent: z.number(), usualPercent: z.number(), since: date }),
    ]),
  ),
  tickets: z.array(z.object({ id, subject: z.string(), clinicId: id })),
});

export type OverviewData = z.infer<typeof overviewSchema>;
export const ranges = ["30d", "90d", "12m"] as const;
export type Range = (typeof ranges)[number];
export const rangeSchema = z.enum(ranges).catch("30d");
