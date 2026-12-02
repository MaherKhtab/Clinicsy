import { z } from "zod";
import { subscriptionStatuses, type State } from "@/features/clinics/contract";
import { fold } from "@/lib/text";
import { dayParam, localDay, oneOf, pageParam, paginate, param } from "@/lib/url";
import { invoiceStatuses, paymentState, paymentStates, subscriptionPayments, type Billing } from "./model";

const common = { q: param, page: pageParam };
export const subscriptionFilters = z.object({ ...common, status: oneOf(subscriptionStatuses), plan: param, interval: oneOf(["month", "year"]), payment: oneOf(subscriptionPayments) });
export const invoiceFilters = z.object({ ...common, status: oneOf(invoiceStatuses), from: dayParam, to: dayParam });
export const paymentFilters = z.object({ ...common, state: oneOf(paymentStates), from: dayParam, to: dayParam });
const SIZE = 12;

const has = (q: string, ...texts: (string | null)[]) => !q || texts.some((t) => t && fold(t).includes(fold(q)));
const within = (state: State, f: { from: string; to: string }) => {
  const day = localDay(state.overview.source.timeZone);
  return (iso: string) => (!f.from || day(iso) >= f.from) && (!f.to || day(iso) <= f.to);
};

export function clinicNames(state: State) {
  const names = new Map(state.overview.clinics.map((c) => [c.id, c.name]));
  return (id: string) => names.get(id) ?? id;
}

export function querySubscriptions(billing: Billing, f: z.infer<typeof subscriptionFilters>) {
  const rows = billing.subscriptions
    .filter((s) => has(f.q, s.clinicName, s.clinicCode) && (!f.status || s.status === f.status) && (!f.plan || s.planId === f.plan) && (!f.interval || s.interval === f.interval) && (!f.payment || s.payment === f.payment))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return paginate(rows, f.page, SIZE);
}

export function queryInvoices(state: State, billing: Billing, f: z.infer<typeof invoiceFilters>) {
  const name = clinicNames(state);
  const inDates = within(state, f);
  return paginate(billing.invoices.filter((i) => has(f.q, i.number, i.reference, name(i.clinicId)) && (!f.status || i.status === f.status) && inDates(i.issuedAt)), f.page, SIZE);
}

export function queryPayments(state: State, billing: Billing, f: z.infer<typeof paymentFilters>) {
  const name = clinicNames(state);
  const inDates = within(state, f);
  const number = new Map(billing.invoices.map((i) => [i.id, i.number]));
  return paginate(billing.payments.filter((p) => has(f.q, p.reference, number.get(p.invoiceId) ?? null, name(p.clinicId)) && (!f.state || paymentState(p) === f.state) && inDates(p.at)), f.page, SIZE);
}
