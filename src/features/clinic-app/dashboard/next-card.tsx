"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { RollingTime } from "@/components/ui/fernly";
import { cn } from "@/lib/utils";
import { clock } from "../time";

type Next = { patient: string; service: string; doctor: string; when: string | null; start: number };

/** العدّ يبدأ من وقت السيرفر وليس من ساعة الجهاز. */
export function NextCard({ next, seconds, className }: { next?: Next; seconds: number; className?: string }) {
  const t = useTranslations("app.next");
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const began = Date.now();
    const id = window.setInterval(() => setLeft(Math.max(0, seconds - Math.floor((Date.now() - began) / 1000))), 1000);
    return () => window.clearInterval(id);
  }, [seconds]);

  return (
    <section aria-labelledby="next-title" className={cn("fy-swirl fy-enter flex min-h-80 flex-col rounded-[20px] p-6", className)}>
      <h2 id="next-title" className="text-lg font-semibold">{t("title")}</h2>
      {!next ? <p className="mt-3">{t("none")}</p> : (
        <>
          <p className="mt-4 flex items-baseline justify-between gap-4 text-2xl font-semibold">
            <bdi>{next.patient}</bdi>
            <time className="tabular-nums" dir="ltr">{clock(next.start)}</time>
          </p>
          <p className="mt-1">{t("with", { service: `⁨${next.service}⁩`, doctor: `⁨${next.doctor}⁩` })}</p>
          {next.when && <p className="mt-1">{next.when}</p>}
          <div className="mt-auto pt-8">
            {left > 0 ? (
              <>
                <p>{t("left")}</p>
                <p role="timer" aria-label={`${t("left")} ${Math.floor(left / 3600)}:${String(Math.floor((left % 3600) / 60)).padStart(2, "0")}`} className="flex text-5xl font-semibold"><RollingTime seconds={left} /></p>
              </>
            ) : <p className="text-3xl font-semibold">{t("now")}</p>}
          </div>
        </>
      )}
    </section>
  );
}
