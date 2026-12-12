import Link from "next/link";
import type { CSSProperties } from "react";
import { Card, Gauge } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import type { getStats } from "@/modules/dashboard/service";
import type { Formats, T } from "./format";

export type StatsData = Awaited<ReturnType<typeof getStats>>;
type Count = number | "few";

/** A masked group ("few" = 1–4) is drawn as a hatched bar of the floor length, with no number. */
const FLOOR = 5;

function Breakdown({ t, f, title, rows }: { t: T; f: Formats; title: string; rows: { key: string; name: string; count: Count }[] }) {
  const max = Math.max(FLOOR, ...rows.map((r) => (r.count === "few" ? FLOOR : r.count)));
  return (
    <div>
      <h3 className="mb-3 font-medium">{title}</h3>
      <ul className="grid gap-3">
        {rows.map((r) => {
          const few = r.count === "few";
          const v = few ? FLOOR : (r.count as number);
          return (
            <li key={r.key}>
              <p className="flex justify-between gap-3">
                <bdi>{r.name}</bdi>
                <span className={few ? "text-sm text-muted" : "font-semibold tabular-nums"}>{few ? t("dash.stats.few") : f.n(v)}</span>
              </p>
              <span aria-hidden className="mt-1 block h-2.5 rounded-full bg-ground">
                <span className={cn("block h-full rounded-full", few ? "hatch" : "bg-chart")} style={{ width: `${(v / max) * 100}%` }} />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Blueprint 3.1 §7: aggregated counts for the period. Breakdowns only on plans that include them. */
export function StatsPanel({ t, f, base, today, s, canBilling, className }: { t: T; f: Formats; base: string; today: string; s: StatsData; canBilling: boolean; className?: string }) {
  const top = Math.max(1, ...s.perDay.map((b) => b.count));
  const many = s.perDay.length > 7;
  const label = (i: number) => !many || i % 5 === 0 || i === s.perDay.length - 1;
  const parts = [
    { key: "completed", value: s.completed, color: "var(--chart)", swatch: "bg-chart" },
    { key: "noShow", value: s.noShow, color: "var(--warn-ink)", swatch: "bg-warn-ink" },
    { key: "cancelled", value: s.cancelled, color: "var(--line)", swatch: "bg-line" },
  ] as const;

  return (
    <Card id="stats" aria-labelledby="stats-title" className={cn("scroll-mt-4", className)}>
      <h2 id="stats-title" className="text-lg font-semibold">{t("dash.stats.title")}</h2>
      <p className="text-muted">{t("dash.stats.note", { from: f.short(s.from), to: f.short(s.to) })}</p>
      {s.total === 0 ? <div className="mt-4"><Empty>{t("dash.stats.empty")}</Empty></div> : (
        <div className="mt-6 grid gap-x-10 gap-y-9 @min-[60rem]:grid-cols-2">
          <div className="flex flex-col">
            <h3 className="font-medium">{t("dash.stats.perDay")}</h3>
            <p className="text-sm text-muted">{t("dash.stats.total")}: <span className="font-semibold text-ink tabular-nums">{f.n(s.total)}</span></p>
            {s.perDay.length > 1 && (
              <ol className={cn("mt-4 grid min-h-52 flex-1", many ? "gap-0.5 sm:gap-1" : "gap-2 sm:gap-3")} style={{ gridTemplateColumns: `repeat(${s.perDay.length}, minmax(0, 1fr))` }}>
                {s.perDay.map((b, i) => (
                  <li key={b.day} aria-label={`${f.long(b.day)}: ${f.n(b.count)}`} className="group relative flex flex-col items-center">
                    <span role="tooltip" className="pointer-events-none absolute -top-2 z-10 -translate-y-full rounded-lg bg-ink px-2 py-1 text-sm whitespace-nowrap text-paper opacity-0 transition-opacity group-hover:opacity-100">
                      {f.short(b.day)}: {f.n(b.count)}
                    </span>
                    <span aria-hidden className="flex w-full flex-1 flex-col items-center justify-end gap-1.5">
                      {!many && <span className="text-sm font-semibold tabular-nums">{b.count || ""}</span>}
                      <span
                        className={cn("fy-bar w-full max-w-16 rounded-t-[4px]", b.count === 0 ? "bg-ground" : b.future ? "hatch" : "bg-chart")}
                        style={{ height: `${Math.max(4, (b.count / top) * 82)}%`, "--i": i } as CSSProperties}
                      />
                    </span>
                    <span aria-hidden className={cn("mt-2 h-5 text-sm whitespace-nowrap", b.day === today ? "font-semibold" : "text-muted")}>
                      {label(i) ? (many ? f.dayNum(b.day) : f.dow(b.day)) : ""}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="flex flex-col">
            <h3 className="font-medium">{t("dash.stats.rate")}</h3>
            <div className="my-auto pt-4">
              <Gauge parts={parts.map((p) => ({ value: p.value, color: p.color }))}>
                <span className="text-5xl leading-none font-semibold tabular-nums">{Math.round((s.completed / s.total) * 100)}%</span>
              </Gauge>
              <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1">
                {parts.map((p) => (
                  <li key={p.key} className="flex items-center gap-2">
                    <span aria-hidden className={cn("size-3.5 rounded-sm", p.swatch)} />
                    {t(`dash.stats.${p.key}`)} <span className="font-semibold tabular-nums">{f.n(p.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {s.byService && s.bySource ? (
            <>
              <Breakdown t={t} f={f} title={t("dash.stats.byService")} rows={s.byService.map((r) => ({ key: r.name, name: r.name, count: r.count }))} />
              <Breakdown t={t} f={f} title={t("dash.stats.bySource")} rows={s.bySource.map((r) => ({ key: r.id, name: t(`dash.source.${r.id as "public"}`), count: r.count }))} />
            </>
          ) : (
            <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-2xl bg-ground px-5 py-3 @min-[60rem]:col-span-2">
              {t("dash.stats.upgrade")}
              {canBilling && <Link href={`${base}/billing`} className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{t("dash.stats.plans")}</Link>}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
