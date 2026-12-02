"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Line, panel } from "./ui";

const steps = ["signup", "setup", "site", "publish"] as const;

/**
 * 5. How it works: sign up, set up the clinic (the real 5 onboarding steps), customise the site, publish.
 * The page's one scroll moment: on wide screens the picture on the side follows the step being read.
 * Without JS or with reduced motion every step still shows, and phones show each picture under its step.
 */
export function HowItWorks() {
  const t = useTranslations("site.how");
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.step))),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const art = useArt();
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-18 border-y border-line bg-paper py-20 md:py-24">
      <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 id="how-title" className="text-3xl leading-tight font-semibold tracking-tight md:text-5xl">{t("title")}</h2>
          <ol className="mt-10 lg:mt-0">
            {steps.map((id, i) => (
              <li
                key={id}
                ref={(el) => { items.current[i] = el; }}
                data-step={i}
                className="flex gap-5 py-8 lg:min-h-[42svh] lg:items-center lg:py-0"
              >
                <span className={cn("grid size-11 shrink-0 place-items-center rounded-full border text-lg font-semibold tabular-nums transition-colors duration-300", active === i ? "border-primary bg-primary text-on-primary" : "border-line text-muted")}>{i + 1}</span>
                <div className={cn("transition-opacity duration-300", active === i ? "opacity-100" : "lg:opacity-45")}>
                  <h3 className="text-2xl font-semibold">{t(`steps.${id}.name`)}</h3>
                  <p className="mt-2 max-w-[44ch] text-lg leading-relaxed text-muted">{t(`steps.${id}.text`)}</p>
                  <div aria-hidden="true" className="mt-6 grid h-64 place-items-center rounded-3xl bg-sky/55 p-5 lg:hidden">{art[i]}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div aria-hidden="true" className="hidden lg:block">
          <div className="sticky top-[calc(4.5rem+12svh)] grid h-[min(30rem,66svh)] rounded-3xl bg-sky/55">
            {art.map((node, i) => (
              <div key={i} className={cn("col-start-1 row-start-1 grid place-items-center p-8 transition-[opacity,translate] duration-500", active === i ? "opacity-100" : "pointer-events-none translate-y-3 opacity-0")}>{node}</div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function useArt(): ReactNode[] {
  const t = useTranslations("site.how.art");
  const checklist = t.raw("checklist") as string[];
  const sections = t.raw("sections") as string[];
  const swatches = ["#0f766e", "#1d4ed8", "#be123c", "#334155"];

  const signup = (
    <div className={cn(panel, "grid w-full max-w-sm gap-3 p-5")}>
      {[t("email"), t("password")].map((label) => (
        <div key={label}>
          <p className="text-xs text-muted">{label}</p>
          <span className="mt-1 block h-10 rounded-xl border border-field" />
        </div>
      ))}
      <span className="mt-1 grid h-11 place-items-center rounded-xl bg-primary text-sm font-medium text-on-primary">{t("create")}</span>
    </div>
  );

  const setup = (
    <ol className={cn(panel, "grid w-full max-w-sm gap-2 p-5")}>
      {checklist.map((label, i) => (
        <li key={label} className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm", i === 3 && "border border-primary bg-sky/40")}>
          <span className={cn("grid size-6 place-items-center rounded-full text-xs", i < 3 ? "bg-primary text-on-primary" : "border border-field text-muted")}>{i < 3 ? <Check className="size-3.5" /> : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );

  const site = (
    <div className={cn(panel, "w-full max-w-sm p-5")}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{t("colour")}</p>
        <span className="rounded-full bg-warn px-2.5 py-1 text-xs text-warn-ink">{t("draft")}</span>
      </div>
      <div className="mt-3 flex gap-2">
        {swatches.map((c, i) => <span key={c} className={cn("size-8 rounded-full", i === 0 && "ring-2 ring-ink ring-offset-2 ring-offset-paper")} style={{ background: c }} />)}
      </div>
      <ul className="mt-5 grid gap-2.5">
        {sections.map((label, i) => (
          <li key={label} className="flex items-center justify-between text-sm">
            {label}
            <span className={cn("flex h-6 w-10 items-center rounded-full p-0.5", i === 2 ? "bg-line" : "justify-end bg-primary")}><span className="size-5 rounded-full bg-paper" /></span>
          </li>
        ))}
      </ul>
    </div>
  );

  const publish = (
    <div className={cn(panel, "w-full max-w-sm overflow-hidden")}>
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <span dir="ltr" className="truncate rounded-md bg-ground px-2 py-1 text-xs text-muted">your-clinic.clinicsy.com</span>
        <span className="ms-auto flex items-center gap-1.5 rounded-full bg-good px-2.5 py-1 text-xs text-good-ink"><span className="size-1.5 rounded-full bg-current" />{t("live")}</span>
      </div>
      <div className="p-5">
        <Line w="70%" className="h-3 bg-field/60" />
        <Line w="90%" className="mt-3" />
        <Line w="60%" className="mt-2" />
        <span className="mt-5 grid h-11 place-items-center rounded-xl bg-primary text-sm font-medium text-on-primary">{t("publish")}</span>
      </div>
    </div>
  );

  return [signup, setup, site, publish];
}
