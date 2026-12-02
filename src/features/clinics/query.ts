import { z } from "zod";
import { fold } from "@/lib/text";
import { buildHref, dayParam, localDay as dayIn, oneOf, pageParam, paginate, param } from "@/lib/url";
import { accountStatuses, subscriptionStatuses, type State } from "./contract";

export const sorts = ["created", "name", "activity"] as const;

/** قيمة غير معروفة في الرابط تُهمل بدل أن تكسر الصفحة. */
export const filtersSchema = z.object({
  q: param,
  account: oneOf(accountStatuses),
  subscription: oneOf(subscriptionStatuses),
  plan: param,
  from: dayParam,
  to: dayParam,
  sort: param.pipe(z.enum(sorts).catch("created")),
  page: pageParam,
});
export type Filters = z.infer<typeof filtersSchema>;
export const PAGE_SIZE = 10;

export const href = (filters: Filters, change: Partial<Filters> = {}) => buildHref("/owner/clinics", filters, change, { sort: "created" });

export function rowsOf(state: State) {
  const subs = new Map(state.overview.subscriptions.map((s) => [s.clinicId, s]));
  // عيادة بلا ملف لا تُعرض بدل أن تكسر الصفحة كلها.
  return state.overview.clinics.flatMap((c) => {
    const profile = state.profiles[c.id];
    return profile ? [{ ...c, profile, subscription: subs.get(c.id) }] : [];
  });
}
export type ClinicRow = ReturnType<typeof rowsOf>[number];

export function queryClinics(state: State, filters: Filters) {
  const day = dayIn(state.overview.source.timeZone);
  const q = fold(filters.q);
  const matched = rowsOf(state).filter((r) => {
    const created = day(r.createdAt);
    return (
      (!q || [r.name, r.profile.email, r.profile.code].some((v) => fold(v).includes(q))) &&
      (!filters.subscription || r.subscription?.status === filters.subscription) &&
      (!filters.plan || r.subscription?.planId === filters.plan) &&
      (!filters.from || created >= filters.from) &&
      (!filters.to || created <= filters.to)
    );
  });
  const counts = Object.fromEntries(accountStatuses.map((s) => [s, matched.filter((r) => r.profile.account === s).length]));
  const rows = matched
    .filter((r) => !filters.account || r.profile.account === filters.account)
    .sort((a, b) =>
      filters.sort === "name" ? a.name.localeCompare(b.name)
      : filters.sort === "activity" ? b.profile.lastActivity.localeCompare(a.profile.lastActivity)
      : b.createdAt.localeCompare(a.createdAt));
  return { ...paginate(rows, filters.page, PAGE_SIZE), all: matched.length, counts };
}
