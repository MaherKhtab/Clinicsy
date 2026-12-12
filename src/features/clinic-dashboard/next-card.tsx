"use client";

import { useEffect, useState } from "react";
import { RollingTime } from "@/components/ui/fernly";
import { cn } from "@/lib/utils";

type Next = { patient: string; service: string; doctor: string; time: string; day: string | null; seconds: number };
type Texts = { title: string; none: string; left: string; now: string };

/** First upcoming appointment with a live countdown. The countdown starts from the server's time, not the device clock. */
export function NextCard({ next, texts, className }: { next: Next | null; texts: Texts; className?: string }) {
  const seconds = next?.seconds ?? 0;
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const began = Date.now();
    setLeft(seconds);
    const id = window.setInterval(() => setLeft(Math.max(0, seconds - Math.floor((Date.now() - began) / 1000))), 1000);
    return () => window.clearInterval(id);
  }, [seconds]);

  return (
    <section aria-labelledby="next-title" className={cn("fy-swirl fy-enter flex min-h-72 flex-col rounded-[20px] p-6", className)}>
      <h2 id="next-title" className="text-lg font-semibold">{texts.title}</h2>
      {!next ? <p className="mt-3">{texts.none}</p> : (
        <>
          <p className="mt-4 flex items-baseline justify-between gap-4 text-2xl font-semibold">
            <bdi>{next.patient}</bdi>
            <time className="tabular-nums" dir="ltr">{next.time}</time>
          </p>
          <p className="mt-1"><bdi>{next.service}</bdi> · <bdi>{next.doctor}</bdi></p>
          {next.day && <p className="mt-1">{next.day}</p>}
          <div className="mt-auto pt-8">
            {left > 0 && left < 100 * 3600 ? (
              <>
                <p>{texts.left}</p>
                <p role="timer" aria-label={`${texts.left} ${Math.floor(left / 3600)}:${String(Math.floor((left % 3600) / 60)).padStart(2, "0")}`} className="flex text-5xl font-semibold">
                  <RollingTime seconds={left} />
                </p>
              </>
            ) : left <= 0 ? <p className="text-3xl font-semibold">{texts.now}</p> : null}
          </div>
        </>
      )}
    </section>
  );
}
