import Link from "next/link";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";
import { Card, Gauge } from "@/components/ui/fernly";
import { Empty } from "@/components/ui/panel";
import { Swatch } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { stats, weekBars, type Range } from "../compute";
import { hasBreakdown, type Workspace } from "../contract";
import type { DayFormat } from "../time";

/** مجموعة أصغر من 5 لا يُعرض رقمها، لأنها قد تدل على شخص بعينه. */
const FEW = 5;

function Breakdown({ title, rows, f }: { title: string; rows: { id: string; name: string; count: number }[]; f: DayFormat }) {
  const t = useTranslations("app.stats");
  const max = Math.max(...rows.map((r) => r.count), FEW);
  return (
    <div>
      <h3 className="mb-3 font-medium">{title}</h3>
      <ul className="grid gap-3">
        {rows.map((r) => (
          <li key={r.id}>
            <p className="flex justify-between gap-3"><bdi>{r.name}</bdi><span className={r.count < FEW ? "text-sm text-muted" : "font-semibold tabular-nums"}>{r.count < FEW ? t("few") : f.n(r.count)}</span></p>
            <span aria-hidden className="mt-1 block h-2.5 rounded-full bg-ground"><span className={cn("block h-full rounded-full", r.count < FEW ? "hatch" : "bg-chart")} style={{ width: `${(Math.max(r.count, FEW) / max) * 100}%` }} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StatsPanel({ w, range, planId, f, className }: { w: Workspace; range: Range; planId?: string; f: DayFormat; className?: string }) {
  const t = useTranslations("app.stats");
  const source = useTranslations("app.source");
  const s = stats(w, range);
  const bars = weekBars(w);
  const top = Math.max(...bars.map((b) => b.count), 1);
  const breakdown = hasBreakdown(planId);
  return (
    <Card id="stats" aria-labelledby="stats-title" className={cn("scroll-mt-4", className)}>
      <h2 id="stats-title" className="text-lg font-semibold">{t("title")}</h2>
      <p className="text-muted">{t("note", { from: f.short(s.from), to: f.short(s.to) })}</p>
      <div className="mt-6 grid gap-x-10 gap-y-9 @min-[60rem]:grid-cols-2">
        <div className="flex flex-col">
          <h3 className="font-medium">{t("week")}</h3>
          <p className="text-sm text-muted">{t("weekHint")}</p>
          <ol className="mt-4 grid min-h-56 flex-1 grid-cols-7 gap-2 sm:gap-3">
            {bars.map((b, i) => (
              <li key={b.day} aria-label={t("bar", { day: f.long(b.day), n: b.count })} className="flex flex-col items-center">
                <span aria-hidden className="flex w-full flex-1 flex-col items-center justify-end gap-1.5">
                  <span className="text-sm font-semibold tabular-nums">{b.count || ""}</span>
                  <span className={cn("fy-bar w-full max-w-16 rounded-full", b.count === 0 ? "bg-ground" : b.future ? "hatch" : "bg-chart")} style={{ height: `${Math.max(8, (b.count / top) * 82)}%`, "--i": i } as CSSProperties} />
                </span>
                <span aria-hidden className={cn("mt-2 text-sm", b.today ? "font-semibold" : "text-muted")}>{f.dowShort(b.day)}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="flex flex-col">
          <h3 className="font-medium">{t("rate")}</h3>
          {s.total === 0 ? <div className="mt-4"><Empty>{t("empty")}</Empty></div> : (
            <>
              <p className="text-sm text-muted">{t("rateHint", { a: f.n(s.completed), b: f.n(s.total) })}</p>
              <div className="my-auto pt-4">
                <Gauge parts={[{ value: s.completed, color: "var(--chart)" }, { value: s.noShow, color: "var(--warn-ink)" }, { value: s.cancelled, color: "var(--line)" }]}>
                  <span className="text-5xl leading-none font-semibold tabular-nums">{Math.round((s.completed / s.total) * 100)}%</span>
                </Gauge>
                <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1">
                  <li className="flex items-center gap-2"><Swatch kind="solid" />{t("completed")}</li>
                  <li className="flex items-center gap-2"><span aria-hidden className="size-3.5 rounded-sm bg-warn-ink" />{t("noShow")}</li>
                  <li className="flex items-center gap-2"><Swatch kind="off" />{t("cancelled")}</li>
                </ul>
              </div>
            </>
          )}
        </div>
        {breakdown ? s.total > 0 && (
          <>
            <Breakdown title={t("services")} rows={s.services} f={f} />
            <Breakdown title={t("sources")} rows={s.sources.map((x) => ({ ...x, name: source(x.id) }))} f={f} />
          </>
        ) : (
          <p className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-2xl bg-ground px-5 py-3 @min-[60rem]:col-span-2">
            {t("upgrade")}
            <Link href="/workspace/settings" className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline">{t("plans")}</Link>
          </p>
        )}
      </div>
    </Card>
  );
}
