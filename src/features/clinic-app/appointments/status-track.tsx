import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { statuses, type ApptStatus } from "../contract";
import { statusLook } from "../dashboard/appt-status";

/** الحالات الخمس كلها، والحالية وحدها ملوّنة. الرمز هو القيمة المخزنة في قاعدة البيانات. */
export function StatusTrack({ value, allowed }: { value: ApptStatus; allowed: string[] }) {
  const t = useTranslations("app.status");
  const d = useTranslations("appt.detail");
  return (
    <ol className="grid gap-2 sm:grid-cols-5">
      {statuses.map((s) => {
        const { icon: Icon, box } = statusLook[s];
        const on = s === value;
        const next = allowed.includes(s);
        return (
          <li key={s} aria-current={on ? "step" : undefined} className={cn("flex items-center gap-3 rounded-2xl px-3.5 py-2.5 sm:flex-col sm:items-start sm:gap-1.5", on ? box : "bg-ground text-muted")}>
            <Icon aria-hidden className="size-5 shrink-0" strokeWidth={on ? 2 : 1.5} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className={cn("block", on && "font-semibold")}>{t(s)}</span>
              <bdi dir="ltr" className="text-sm">{s}</bdi>
            </span>
            <span className="text-sm">{on ? d("now") : next ? d("canNext") : ""}</span>
          </li>
        );
      })}
    </ol>
  );
}
