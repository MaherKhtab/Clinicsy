import { CheckCheck, CircleCheck, CircleX, Hourglass, UserX, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { ApptStatus } from "../contract";

/** لكل حالة لون وأيقونة ونص معاً، فلا يُعتمد على اللون وحده. نفسها في القائمة والتقويم والتفاصيل. */
export const statusLook: Record<ApptStatus, { icon: LucideIcon; box: string; mark: string }> = {
  pending: { icon: Hourglass, box: "bg-paper text-ink outline-1 -outline-offset-1 outline-dashed outline-field", mark: "hatch" },
  confirmed: { icon: CircleCheck, box: "bg-sky text-ink", mark: "bg-chart" },
  completed: { icon: CheckCheck, box: "bg-good text-good-ink", mark: "bg-good-ink" },
  cancelled: { icon: CircleX, box: "bg-bad text-bad-ink", mark: "bg-danger" },
  no_show: { icon: UserX, box: "bg-warn text-warn-ink", mark: "bg-warn-ink" },
};

export function ApptStatusBadge({ value, large }: { value: ApptStatus; large?: boolean }) {
  const { icon: Icon, box } = statusLook[value];
  return (
    <span className={cn("inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-0.5 leading-snug", large ? "px-3 py-1.5 font-medium" : "text-sm", box)}>
      <Icon aria-hidden className={large ? "size-5 shrink-0" : "size-4 shrink-0"} strokeWidth={1.75} />
      {useTranslations("app.status")(value)}
    </span>
  );
}
