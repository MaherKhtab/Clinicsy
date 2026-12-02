import { ArrowDown, BadgeCheck, CalendarCheck, Database, FileText, FileX, KeyRound, Languages, MapPin, NotebookPen, Stethoscope, UserRound, UserRoundCog } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { cta, wrap } from "../home/ui";
import { about, type Lang } from "./data";

/**
 * Each principle is how the product works today (see the source it rests on):
 * data: 0002_rls.sql; languages: notifications/templates.ts renders per patient locale;
 * scope: patients have an admin_note, no clinical fields; rights: exportPatient / erasePatient;
 * security: auth/mfa.ts + modules/audit; honest: plans from the database, testimonials/data.ts.
 */
const principles = [
  ["data", Database],
  ["languages", Languages],
  ["scope", FileX],
  ["rights", UserRoundCog],
  ["security", KeyRound],
  ["honest", BadgeCheck],
] as const;

const before = [NotebookPen, FileText, Stethoscope] as const;

/**
 * /about: the product's reason to exist and the principles it keeps, all true to the code.
 * The founders' story, the team and the location come from ./data.ts and stay hidden until filled.
 */
export async function AboutPage() {
  const [t, locale] = await Promise.all([getTranslations("about"), getLocale()]);
  const lang = (["ar", "de", "en"].includes(locale) ? locale : "en") as Lang;
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const story = about.story?.[lang] ?? [];
  const hasPlace = Boolean(about.location || about.founded);

  return (
    <>
      <header className={cn(wrap, "py-14 lg:py-20")}>
        <h1 className="fy-rise max-w-[20ch] text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
        <p className="fy-rise mt-5 max-w-[62ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
      </header>

      <section aria-labelledby="why-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={cn(wrap, "grid items-center gap-12 lg:grid-cols-2 lg:gap-16")}>
          <div>
            <h2 id="why-title" className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">{t("problem.title")}</h2>
            <div className="mt-6 grid max-w-[58ch] gap-4 text-lg leading-relaxed text-muted">
              {(t.raw("problem.paragraphs") as string[]).map((p) => <p key={p}>{p}</p>)}
            </div>
          </div>
          <div aria-hidden="true" className="rounded-3xl border border-line bg-ground p-6 md:p-8">
            <p className="text-sm font-medium text-muted">{t("problem.before")}</p>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {(t.raw("problem.beforeItems") as string[]).map((item, i) => {
                const Icon = before[i] ?? FileText;
                return (
                  <li key={item} className={cn("rounded-2xl border border-dashed border-line bg-paper p-4 text-sm", i === 1 && "sm:translate-y-3", i === 2 && "sm:-rotate-1")}>
                    <Icon className="size-5 text-muted" />
                    <span className="mt-2 block font-medium">{item}</span>
                  </li>
                );
              })}
            </ul>
            <ArrowDown className="mx-auto my-5 size-6 text-primary" />
            <p className="text-sm font-medium text-primary">{t("problem.after")}</p>
            <div className="mt-3 flex items-center gap-4 rounded-2xl border border-primary bg-paper p-5">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-on-primary"><CalendarCheck className="size-6" /></span>
              <span className="text-lg font-semibold">{t("problem.afterItem")}</span>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="principles-title" className="py-20 md:py-24">
        <div className={wrap}>
          <h2 id="principles-title" className="text-3xl font-semibold tracking-tight md:text-4xl">{t("principles.title")}</h2>
          <p className="mt-4 max-w-[56ch] text-lg leading-relaxed text-muted">{t("principles.lead")}</p>
          <ul className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {principles.map(([key, Icon]) => (
              <li key={key} className="rounded-3xl border border-line bg-paper p-7">
                <span className="grid size-11 place-items-center rounded-xl bg-sky text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                <h3 className="mt-5 text-lg font-semibold">{t(`principles.items.${key}.title`)}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`principles.items.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {(story.length > 0 || about.team.length > 0 || hasPlace) && (
        <section aria-label={t("story.title")} className="border-t border-line bg-paper py-20 md:py-24">
          <div className={cn(wrap, "grid gap-16")}>
            {story.length > 0 && (
              <div>
                <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{t("story.title")}</h2>
                <div className="mt-6 grid max-w-[64ch] gap-4 text-lg leading-relaxed">{story.map((p) => <p key={p}>{p}</p>)}</div>
              </div>
            )}
            {about.team.length > 0 && (
              <div>
                <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{t("team.title")}</h2>
                <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {about.team.map((m) => (
                    <li key={m.id} className="rounded-3xl border border-line bg-ground p-5">
                      {m.photo ? (
                        <Image src={m.photo} alt="" width={480} height={480} className="aspect-square w-full rounded-2xl object-cover" />
                      ) : (
                        <span className="grid aspect-square w-full place-items-center rounded-2xl bg-sky text-primary"><UserRound className="size-12" aria-hidden="true" /></span>
                      )}
                      <p className="mt-4 font-semibold">{m.name}</p>
                      <p className="text-sm text-muted">{m.role[lang]}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {hasPlace && (
              <div>
                <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{t("place.title")}</h2>
                <p className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-lg">
                  {about.location && <span className="inline-flex items-center gap-2"><MapPin className="size-5 text-primary" aria-hidden="true" />{about.location[lang]}</span>}
                  {about.founded && <span className="text-muted">{t("place.founded", { year: about.founded })}</span>}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="about-close-title" className="border-t border-line bg-paper">
        <div className={cn(wrap, "flex flex-col items-start justify-between gap-8 py-16 md:flex-row md:items-center")}>
          <div>
            <h2 id="about-close-title" className="text-3xl font-semibold tracking-tight md:text-4xl">{t("close.title")}</h2>
            <p className="mt-3 text-lg text-muted">{t("close.text")}</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/contact" className={cta("primary", "px-7")}>{t("close.contact")}</Link>
            <Link href="/partners" className={cta("quiet", "px-7")}>{t("close.partners")}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
