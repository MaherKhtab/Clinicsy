import { z } from "zod";
import { dayParam, oneOf, param } from "@/lib/url";
import { ranges } from "./compute";
import { statuses } from "./contract";

export const views = ["day", "week", "month"] as const;
export type View = (typeof views)[number];

export const dashboardQuery = z.object({
  range: param.pipe(z.enum(ranges).catch("7d")),
  view: param.pipe(z.enum(views).catch("day")),
  date: dayParam,
  doctor: param,
  branch: param,
  status: oneOf(statuses),
});
export type DashboardQuery = z.infer<typeof dashboardQuery>;

/** تغيير خيار واحد يحفظ البقية. */
export function dashboardHref(q: DashboardQuery, change: Partial<DashboardQuery> = {}, hash = "", base = "/workspace/dashboard") {
  const defaults: Partial<DashboardQuery> = { range: "7d", view: "day" };
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...q, ...change })) if (v && v !== defaults[k as keyof DashboardQuery]) params.set(k, v);
  return `${base}${params.size ? `?${params}` : ""}${hash}`;
}
