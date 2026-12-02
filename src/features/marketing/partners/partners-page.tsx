import { Check, ClipboardList, Globe, MonitorCog, Stethoscope, UserRound, X } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { cta, wrap } from "../home/ui";
import { ApplyForm } from "./apply-form";

const who = [
  ["agency", Globe],
  ["it", MonitorCog],
  ["consultant", ClipboardList],
] as const;
const steps = ["apply", "signup", "invite", "build"] as const;

/**
 * /partners: the partner programme. Everything it describes is how Clinicsy already works
 * (the clinic owns the account, invites the partner as "admin", which has every permission but billing.manage:
 * see 0003_reference_data.sql). The form saves to partner_applications via applyPartnerAction.
 */
export async function PartnersPage() {
  const t = await getTranslations("partners");
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  return (
    <>
      <section aria-labelledby="partners-title" className="relative overflow-hidden">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--line)_1px,transparent_1.5px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_55%_70%_at_78%_45%,black,transparent)]" />
        <div className={cn(wrap, "relative grid items-center gap-14 py-16 lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[7fr_5fr] lg:py-10")}>
          <div>
            <h1 id="partners-title" className="fy-rise max-w-[17ch] text-4xl leading-[1.08] font-semibold tracking-tight text-balance md:text-6xl">{t("hero.title")}</h1>
            <p className="fy-rise mt-6 max-w-[52ch] text-lg leading-relaxed text-muted md:text-xl" style={step(1)}>{t("hero.lead")}</p>
            <div className="fy-rise mt-8 flex flex-col gap-3 sm:flex-row" style={step(2)}>
              <a href="#apply" className={cta("primary", "px-7")}>{t("hero.apply")}</a>
              <a href="#how" className={cta("quiet", "px-7")}>{t("hero.how")}</a>
            </div>
          </div>
          <TeamCard />
        </div>
      </section>

      <section aria-labelledby="who-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="who-title" className="text-3xl font-semibold tracking-tight md:text-5xl">{t("who.title")}</h2>
          <ul className="mt-12 grid gap-5 md:grid-cols-3">
            {who.map(([k, Icon]) => (
              <li key={k} className="rounded-3xl border border-line bg-ground p-7">
                <span className="grid size-12 place-items-center rounded-2xl bg-sky text-primary"><Icon className="size-6" aria-hidden="true" /></span>
                <h3 className="mt-6 text-xl font-semibold">{t(`who.items.${k}.name`)}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`who.items.${k}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how" aria-labelledby="how-title" className="scroll-mt-18 py-20 md:py-24">
        <div className={cn(wrap, "grid gap-14 lg:grid-cols-[7fr_5fr]")}>
          <div>
            <h2 id="how-title" className="text-3xl font-semibold tracking-tight md:text-5xl">{t("work.title")}</h2>
            <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-muted">{t("work.lead")}</p>
            <ol className="mt-10 grid gap-8">
              {steps.map((k, i) => (
                <li key={k} className="flex gap-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full border border-primary font-semibold text-primary tabular-nums">{i + 1}</span>
                  <div>
                    <h3 className="text-xl font-semibold">{t(`work.steps.${k}.name`)}</h3>
                    <p className="mt-1.5 max-w-[56ch] leading-relaxed text-muted">{t(`work.steps.${k}.text`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <aside aria-labelledby="access-title" className="h-fit rounded-3xl border border-line bg-paper p-7 lg:sticky lg:top-26">
            <h3 id="access-title" className="text-lg font-semibold">{t("work.access")}</h3>
            <ul className="mt-5 grid gap-3">
              {(t.raw("work.can") as string[]).map((c) => (
                <li key={c} className="flex items-center gap-3"><Check className="size-5 shrink-0 text-primary" aria-hidden="true" />{c}</li>
              ))}
              <li className="flex items-center gap-3 text-muted"><X className="size-5 shrink-0" aria-hidden="true" /><s>{t("work.cannot")}</s></li>
            </ul>
            <p className="mt-6 border-t border-line pt-5 text-sm leading-relaxed text-muted">{t("work.note")}</p>
          </aside>
        </div>
      </section>

      <section id="apply" aria-labelledby="apply-title" className="scroll-mt-18 border-t border-line bg-sky/35 py-20 md:py-24">
        <div className={cn(wrap, "grid gap-12 lg:grid-cols-[5fr_7fr]")}>
          <div>
            <h2 id="apply-title" className="text-3xl font-semibold tracking-tight md:text-5xl">{t("form.title")}</h2>
            <p className="mt-4 max-w-[40ch] text-lg leading-relaxed text-muted">{t("form.lead")}</p>
          </div>
          <ApplyForm />
        </div>
      </section>
    </>
  );
}

/** The clinic's team list with the partner invited as administrator: the arrangement the page offers. Decorative. */
async function TeamCard() {
  const [s, p] = await Promise.all([getTranslations("site.sample"), getTranslations("partners")]);
  const rows = [
    { name: s("doctor"), role: p("roleOwner"), icon: Stethoscope },
    { name: p("you"), role: p("roleAdmin"), icon: UserRound, you: true },
    { name: s("doctor2"), role: p("roleDoctor"), icon: Stethoscope },
  ];
  return (
    <div aria-hidden="true" className="fy-enter rounded-3xl border border-line bg-paper p-6 shadow-[0_40px_70px_-40px_color-mix(in_oklab,var(--ink)_45%,transparent)]" style={{ "--i": 3 } as React.CSSProperties}>
      <p className="text-sm text-muted">{s("clinic")}</p>
      <p className="mt-1 text-lg font-semibold">{p("team")}</p>
      <ul className="mt-5 grid gap-2">
        {rows.map((r) => (
          <li key={r.name} className={cn("flex items-center gap-3 rounded-2xl border p-3", r.you ? "border-primary bg-sky/45" : "border-line")}>
            <span className={cn("grid size-10 place-items-center rounded-full", r.you ? "bg-primary text-on-primary" : "bg-ground text-primary")}><r.icon className="size-5" /></span>
            <span className="font-medium">{r.name}</span>
            <span className={cn("ms-auto rounded-full px-3 py-1 text-xs", r.you ? "bg-primary text-on-primary" : "bg-ground text-muted")}>{r.role}</span>
          </li>
        ))}
      </ul>
      <p className="mt-5 flex items-center gap-2 rounded-xl bg-ground px-4 py-3 text-sm text-muted"><X className="size-4 shrink-0" />{p("work.cannot")}</p>
    </div>
  );
}
