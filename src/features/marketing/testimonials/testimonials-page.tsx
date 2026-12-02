import { Baby, Check, Droplet, PersonStanding, Quote, ScanEye, Smile, Stethoscope } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { TRIAL_DAYS } from "@/modules/clinics/service";
import { cta, wrap } from "../home/ui";
import { testimonials, type Testimonial } from "./data";

const icons = { dental: Smile, derma: Droplet, eye: ScanEye, physio: PersonStanding, kids: Baby, general: Stethoscope } as const;

/**
 * /testimonials: reviews from ./data.ts only. With none yet, the page says so plainly and offers
 * the trial and the demo instead of filling the space with invented quotes.
 */
export async function TestimonialsPage({ signedIn }: { signedIn: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("testimonials"), getLocale()]);
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const actions = (
    <div className="flex flex-col gap-3 sm:flex-row">
      {signedIn ? <Link href="/app" className={cta("primary", "px-7")}>{t("dashboard")}</Link> : <Link href="/signup" className={cta("primary", "px-7")}>{t("start")}</Link>}
      <Link href="/site/demo" className={cta("quiet", "px-7")}>{t("demo")}</Link>
    </div>
  );
  const [first, ...rest] = testimonials;

  return (
    <>
      <div className={cn(wrap, "py-14 lg:py-20")}>
        <header className="max-w-3xl">
          <h1 className="fy-rise text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
          <p className="fy-rise mt-5 max-w-[56ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
        </header>

        <div className="mt-14 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14">
          {first ? (
            <div className="grid content-start gap-5">
              <Card item={first} t={t} locale={locale} large />
              {rest.length > 0 && (
                <ul className="grid gap-5 md:grid-cols-2">
                  {rest.map((r) => <li key={r.id} className="contents"><Card item={r} t={t} locale={locale} /></li>)}
                </ul>
              )}
            </div>
          ) : (
            <section aria-labelledby="empty-title" className="rounded-3xl border border-dashed border-line bg-paper p-8 md:p-12">
              <span className="grid size-14 place-items-center rounded-2xl bg-sky text-primary"><Quote className="size-7" aria-hidden="true" /></span>
              <h2 id="empty-title" className="mt-6 text-2xl font-semibold md:text-3xl">{t("emptyTitle")}</h2>
              <p className="mt-3 max-w-[56ch] text-lg leading-relaxed text-muted">{t("emptyText")}</p>
              <div className="mt-8">{actions}</div>
            </section>
          )}

          <aside aria-labelledby="rules-title" className="h-fit rounded-3xl border border-line bg-paper p-7 lg:sticky lg:top-26">
            <h2 id="rules-title" className="text-lg font-semibold">{t("rules.title")}</h2>
            <ul className="mt-5 grid gap-3.5">
              {(t.raw("rules.items") as string[]).map((r) => (
                <li key={r} className="flex gap-3 leading-relaxed"><Check className="mt-1 size-4.5 shrink-0 text-primary" aria-hidden="true" />{r}</li>
              ))}
            </ul>
          </aside>
        </div>
      </div>

      {first && (
        <section aria-labelledby="t-close-title" className="border-t border-line bg-paper">
          <div className={cn(wrap, "flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center")}>
            <div>
              <h2 id="t-close-title" className="text-3xl font-semibold tracking-tight md:text-4xl">{t("close.title")}</h2>
              <p className="mt-3 text-lg text-muted">{t("close.text", { trialDays: TRIAL_DAYS })}</p>
            </div>
            {actions}
          </div>
        </section>
      )}
    </>
  );
}

type T = Awaited<ReturnType<typeof getTranslations<"testimonials">>>;

function Card({ item, t, locale, large }: { item: Testimonial; t: T; locale: string; large?: boolean }) {
  const Icon = item.specialty ? icons[item.specialty] : Stethoscope;
  const since = item.since ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(item.since)) : null;
  return (
    <figure className={cn("flex flex-col rounded-3xl border border-line bg-paper", large ? "p-8 md:p-10" : "p-7")}>
      <Quote className={cn("text-primary", large ? "size-9" : "size-7")} aria-hidden="true" />
      <blockquote lang={item.lang} dir={item.lang === "ar" ? "rtl" : "ltr"} className={cn("mt-4 leading-relaxed text-pretty", large ? "text-2xl md:text-3xl" : "text-lg")}>
        <p>{item.quote}</p>
      </blockquote>
      {item.lang !== locale && <p className="mt-3 text-sm text-muted">{t(`language.${item.lang}`)}</p>}
      <span aria-hidden="true" className="block h-6 shrink-0" />
      <figcaption className="mt-auto flex items-center gap-3 border-t border-line pt-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sky text-primary"><Icon className="size-5" aria-hidden="true" /></span>
        <span className="min-w-0">
          {/* Who said it, in the quote's own language and direction, so punctuation lands correctly. */}
          <span lang={item.lang} dir={item.lang === "ar" ? "rtl" : "ltr"} className="block">
            <span className="block font-semibold">{item.name}</span>
            <span className="block text-sm text-muted">{[item.role, item.clinic, item.city].filter(Boolean).join(item.lang === "ar" ? "، " : ", ")}</span>
          </span>
          {item.specialty && <span className="block text-sm text-muted">{t(`specialties.${item.specialty}`)}</span>}
          {since && <span className="block text-sm text-muted">{t("since", { date: since })}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
