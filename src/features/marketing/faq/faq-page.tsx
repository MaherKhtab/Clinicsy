import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { TRIAL_DAYS } from "@/modules/clinics/service";
import { REMINDER_LEAD_MS } from "@/modules/notifications/queue";
import { cta, wrap } from "../home/ui";
import { FaqBrowser, type FaqGroup } from "./faq-browser";

type RawItem = { q: string; a: string; link?: { href: string; label: string } };
type RawGroup = { title: string; items: Record<string, RawItem> };

/**
 * /faq: every question, grouped by topic. Numbers in the answers (trial length, reminder time)
 * come from the backend constants, so the answers change when the code does.
 */
export async function FaqPage({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations("faq");
  const vars: Record<string, number> = { trialDays: TRIAL_DAYS, reminderHours: Math.round(REMINDER_LEAD_MS / 3_600_000) };
  const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m));

  const raw = t.raw("groups") as Record<string, RawGroup>;
  const groups: FaqGroup[] = Object.entries(raw).map(([gid, g]) => ({
    id: gid,
    title: g.title,
    items: Object.entries(g.items).map(([iid, i]) => ({ id: `${gid}-${iid}`, q: i.q, a: fill(i.a), link: i.link })),
  }));
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;

  return (
    <>
      <div className={cn(wrap, "py-14 lg:py-20")}>
        <header className="mb-12">
          <h1 className="fy-rise text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
          <p className="fy-rise mt-5 max-w-[60ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
        </header>
        <FaqBrowser groups={groups} />
      </div>

      <section aria-labelledby="faq-close-title" className="border-t border-line bg-paper">
        <div className={cn(wrap, "flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center")}>
          <div>
            <h2 id="faq-close-title" className="text-3xl font-semibold tracking-tight md:text-4xl">{t("close.title")}</h2>
            <p className="mt-3 text-lg text-muted">{t("close.text", { trialDays: TRIAL_DAYS })}</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            {signedIn ? (
              <Link href="/app" className={cta("primary", "px-7")}>{t("close.dashboard")}</Link>
            ) : (
              <Link href="/signup" className={cta("primary", "px-7")}>{t("close.start")}</Link>
            )}
            <Link href="/site/demo" className={cta("quiet", "px-7")}>{t("close.demo")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
