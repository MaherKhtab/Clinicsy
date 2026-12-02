import type { DictKey } from "@/lib/i18n/dictionaries";

export interface HoursRow { weekday: number; startTime: string; endTime: string; kind: "open" | "break" }

/** Weekly opening-hours inputs: one open interval + optional break per weekday (Monday first). */
export function HoursGrid({ rows, t, defaults }: { rows: HoursRow[]; t: (k: DictKey) => string; defaults?: boolean }) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <table className="table">
      <thead>
        <tr><th></th><th>{t("branches.from")}</th><th>{t("branches.to")}</th><th>{t("branches.break")}</th></tr>
      </thead>
      <tbody>
        {order.map((d) => {
          const open = rows.find((r) => r.weekday === d && r.kind === "open");
          const brk = rows.find((r) => r.weekday === d && r.kind === "break");
          const isOpen = open ? true : defaults ? d >= 1 && d <= 5 : false;
          const dayLabel = t(`weekday.${d}` as DictKey);
          return (
            <tr key={d}>
              <td>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name={`day${d}_open`} defaultChecked={isOpen} />
                  {dayLabel}
                </label>
              </td>
              <td><input type="time" name={`day${d}_start`} defaultValue={open?.startTime.slice(0, 5) ?? "09:00"} className="input" aria-label={`${dayLabel} ${t("branches.from")}`} /></td>
              <td><input type="time" name={`day${d}_end`} defaultValue={open?.endTime.slice(0, 5) ?? "17:00"} className="input" aria-label={`${dayLabel} ${t("branches.to")}`} /></td>
              <td>
                <div className="flex gap-1">
                  <input type="time" name={`day${d}_bstart`} defaultValue={brk?.startTime.slice(0, 5) ?? ""} className="input" aria-label={`${dayLabel} ${t("branches.break")} ${t("branches.from")}`} />
                  <input type="time" name={`day${d}_bend`} defaultValue={brk?.endTime.slice(0, 5) ?? ""} className="input" aria-label={`${dayLabel} ${t("branches.break")} ${t("branches.to")}`} />
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
