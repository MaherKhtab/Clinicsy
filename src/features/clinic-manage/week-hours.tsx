import { ActionForm, SubmitButton, type FormMessages } from "@/components/action-form";
import { button, field } from "@/components/ui/button";
import type { ActionState } from "@/lib/action";
import { cn } from "@/lib/utils";

export type HourRow = { weekday: number; startTime: string; endTime: string; kind: "open" | "break" };
type Texts = { day: string; from: string; to: string; break: string; save: string; hint: string };

/** Week starts on Saturday in Arabic (as the clinics there work), on Monday otherwise. */
export const weekOrder = (locale: string) => (locale === "ar" ? [6, 0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0]);

/** The days' names in the member's language (2024-01-07 was a Sunday). */
export function weekdayNames(locale: string, style: "long" | "short" = "long") {
  const f = new Intl.DateTimeFormat(locale, { weekday: style, timeZone: "UTC" });
  return Array.from({ length: 7 }, (_, d) => f.format(new Date(Date.UTC(2024, 0, 7 + d))));
}

/**
 * Weekly hours as one open span and an optional break per day, posted to hoursAction (field names day{d}_open,
 * day{d}_start, day{d}_end, day{d}_bstart, day{d}_bend, read by parseHoursGrid).
 */
export function WeekHours({ rows, action, msgs, locale, texts, idPrefix, readOnly }: {
  rows: HourRow[]; action: (prev: ActionState, fd: FormData) => Promise<ActionState>; msgs: FormMessages; locale: string; texts: Texts; idPrefix: string; readOnly?: boolean;
}) {
  const names = weekdayNames(locale);
  const time = cn(field, "h-10 w-full min-w-0 px-2 tabular-nums");
  return (
    <ActionForm action={action} messages={msgs} className="grid gap-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-start">
          <thead>
            <tr className="text-sm text-muted">
              <th scope="col" className="pb-2 text-start font-normal">{texts.day}</th>
              <th scope="col" className="pb-2 text-start font-normal">{texts.from}</th>
              <th scope="col" className="pb-2 text-start font-normal">{texts.to}</th>
              <th scope="col" className="pb-2 text-start font-normal" colSpan={2}>{texts.break}</th>
            </tr>
          </thead>
          <tbody>
            {weekOrder(locale).map((d) => {
              const open = rows.find((r) => r.weekday === d && r.kind === "open");
              const brk = rows.find((r) => r.weekday === d && r.kind === "break");
              const id = `${idPrefix}-${d}`;
              return (
                <tr key={d} className="border-t border-line/50">
                  <th scope="row" className="py-2 pe-3 text-start font-normal">
                    <label htmlFor={`${id}-open`} className="flex min-h-10 cursor-pointer items-center gap-2.5">
                      <input id={`${id}-open`} type="checkbox" name={`day${d}_open`} defaultChecked={Boolean(open)} disabled={readOnly} className="size-5 accent-[var(--primary)]" />
                      {names[d]}
                    </label>
                  </th>
                  <td className="py-2 pe-2"><input type="time" lang="en-GB" name={`day${d}_start`} defaultValue={open?.startTime.slice(0, 5) ?? "09:00"} disabled={readOnly} aria-label={`${names[d]} ${texts.from}`} className={time} /></td>
                  <td className="py-2 pe-2"><input type="time" lang="en-GB" name={`day${d}_end`} defaultValue={open?.endTime.slice(0, 5) ?? "17:00"} disabled={readOnly} aria-label={`${names[d]} ${texts.to}`} className={time} /></td>
                  <td className="py-2 pe-2"><input type="time" lang="en-GB" name={`day${d}_bstart`} defaultValue={brk?.startTime.slice(0, 5) ?? ""} disabled={readOnly} aria-label={`${names[d]} ${texts.break} ${texts.from}`} className={time} /></td>
                  <td className="py-2"><input type="time" lang="en-GB" name={`day${d}_bend`} defaultValue={brk?.endTime.slice(0, 5) ?? ""} disabled={readOnly} aria-label={`${names[d]} ${texts.break} ${texts.to}`} className={time} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted">{texts.hint}</p>
      {!readOnly && <SubmitButton className={button("primary", "justify-self-start rounded-full")}>{texts.save}</SubmitButton>}
    </ActionForm>
  );
}
