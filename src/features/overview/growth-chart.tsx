"use client";

import { Direction } from "radix-ui";
import { useTranslations } from "next-intl";
import { useRef, useState, type KeyboardEvent } from "react";
import { Swatch } from "@/components/ui/status";
import { cn } from "@/lib/utils";

export type GrowthBar = { label: string; full: string; paid: number; trial: number };

/** خطوة صحيحة تعطي ثلاثة إلى خمسة خطوط، لأن نصف اشتراك غير موجود. */
function axis(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find((s) => max / s <= 4) ?? Math.ceil(max / 4);
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

export function GrowthChart({ bars }: { bars: GrowthBar[] }) {
  const t = useTranslations("overview.growth");
  const rtl = Direction.useDirection() === "rtl";
  const [picked, setPicked] = useState<number | null>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.min(picked ?? bars.length - 1, bars.length - 1);
  const bar = bars[index];
  const ticks = axis(Math.max(...bars.map((b) => b.paid + b.trial)));
  const top = ticks.at(-1) ?? 1;
  // بلا أعمدة لا يوجد ما يُعرض (كان يكسر الصفحة عند قراءة bar.full).
  if (!bar) return null;

  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[e.key];
    const next = step ? index + step : e.key === "Home" ? 0 : e.key === "End" ? bars.length - 1 : -1;
    if (next < 0 || next >= bars.length) return;
    e.preventDefault();
    setPicked(next);
    refs.current[next]?.focus();
  };

  return (
    <>
      <dl className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <div>
          <dt className="sr-only">{t("date")}</dt>
          <dd className="min-w-40">{t("until", { at: bar.full })}</dd>
        </div>
        <div className="flex items-center gap-2">
          <Swatch kind="solid" />
          <dt className="text-muted">{t("paid")}</dt>
          <dd className="min-w-5 font-semibold tabular-nums">{bar.paid}</dd>
        </div>
        <div className="flex items-center gap-2">
          <Swatch kind="hatch" />
          <dt className="text-muted">{t("trial")}</dt>
          <dd className="min-w-5 font-semibold tabular-nums">{bar.trial}</dd>
        </div>
      </dl>

      <div className="mt-5 @container grid grid-cols-[auto_minmax(0,1fr)] gap-x-3" onPointerLeave={() => setPicked(null)}>
        <div aria-hidden className="relative w-5 text-end text-sm text-muted tabular-nums">
          {ticks.map((v) => (
            <span key={v} className="absolute end-0 translate-y-1/2 leading-none" style={{ bottom: `${(v / top) * 100}%` }}>{v}</span>
          ))}
        </div>
        <div role="group" aria-label={t("chart")} onKeyDown={onKey} className="relative flex h-52 items-stretch">
          {ticks.map((v) => (
            <span key={v} aria-hidden className={cn("absolute inset-x-0 border-t border-line", v > 0 && "opacity-45")} style={{ bottom: `${(v / top) * 100}%` }} />
          ))}
          {bars.map((b, i) => (
            <button
              key={b.full}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              tabIndex={i === index ? 0 : -1}
              aria-pressed={i === index}
              aria-label={`${b.full}: ${t("paid")} ${b.paid}, ${t("trial")} ${b.trial}`}
              onPointerEnter={() => setPicked(i)}
              onFocus={() => setPicked(i)}
              onClick={() => setPicked(i)}
              className={cn("relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-0.5 rounded-t-lg", i === index && "bg-sky/60")}
            >
              {b.trial > 0 && <span className="hatch w-[55%] max-w-8 rounded-t-sm" style={{ height: `${(b.trial / top) * 100}%` }} />}
              {b.paid > 0 && <span className={cn("w-[55%] max-w-8 bg-chart", !b.trial && "rounded-t-sm")} style={{ height: `${(b.paid / top) * 100}%` }} />}
            </button>
          ))}
        </div>
        <div aria-hidden className="col-start-2 mt-2 flex text-center text-sm text-muted">
          {bars.map((b, i) => (
            <span
              key={b.full}
              className={cn(
                "flex min-w-0 flex-1 whitespace-nowrap",
                i === bars.length - 1 ? "justify-end @xl:justify-center" : "justify-center",
                (bars.length - 1 - i) % 4 !== 0 && "invisible",
                (bars.length - 1 - i) % 4 === 2 && "@sm:visible",
                (bars.length - 1 - i) % 2 === 1 && "@xl:visible",
                i === index && "text-ink",
              )}
            >
              <span>{b.label}</span>
            </span>
          ))}
        </div>
      </div>

      <details className="mt-4">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-primary underline-offset-4 hover:underline">{t("table")}</summary>
        <table className="w-full max-w-md text-start tabular-nums">
          <thead className="text-muted">
            <tr>
              {(["date", "paid", "trial"] as const).map((k) => (
                <th key={k} scope="col" className="py-1.5 text-start font-normal">{t(k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bars.map((b) => (
              <tr key={b.full} className="border-t border-line/60">
                <th scope="row" className="py-1.5 text-start font-normal">{b.full}</th>
                <td>{b.paid}</td>
                <td>{b.trial}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
