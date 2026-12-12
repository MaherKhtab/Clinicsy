import { CheckCheck, CircleCheck, CircleX, Hourglass, UserX, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { T } from "./format";

export const STATUSES = ["pending", "confirmed", "completed", "cancelled", "no_show"] as const;
export type ApptStatus = (typeof STATUSES)[number];

/** Each status has a colour, an icon and its word together, so colour is never the only signal. */
export const statusLook: Record<ApptStatus, { icon: LucideIcon; box: string }> = {
  pending: { icon: Hourglass, box: "bg-paper text-ink outline-1 -outline-offset-1 outline-dashed outline-field" },
  confirmed: { icon: CircleCheck, box: "bg-sky text-ink" },
  completed: { icon: CheckCheck, box: "bg-good text-good-ink" },
  cancelled: { icon: CircleX, box: "bg-bad text-bad-ink" },
  no_show: { icon: UserX, box: "bg-warn text-warn-ink" },
};

export function StatusBadge({ value, t }: { value: ApptStatus; t: T }) {
  const { icon: Icon, box } = statusLook[value];
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-0.5 text-sm leading-snug", box)}>
      <Icon aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
      {t(`status.${value}`)}
    </span>
  );
}
