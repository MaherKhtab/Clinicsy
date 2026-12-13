import { Check, ClipboardList, Globe, Palette, UserPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { THEME_PRESETS } from "@/modules/website/sections";
import { StepCard } from "./step-card";
import { Section, drawnButton, withAddress } from "./ui";

/** Some of the real website colours, the ones that sit well on this page. */
const swatches = ["blue", "teal", "slate", "rose"] as const;
const steps = ["signup", "setup", "site", "publish"] as const;
const icons = { signup: UserPlus, setup: ClipboardList, site: Palette, publish: Globe };

/**
 * 3. How it works: sign up, set up the clinic (the real 5 onboarding steps), customise the site, publish.
 * Four cards side by side, each turning over to the screen the step happens on, with its explanation underneath.
 */
export async function HowItWorks() {
  const [t, a] = await Promise.all([getTranslations("site.how"), getTranslations("site.how.art")]);
  const checklist = a.raw("checklist") as string[];
  const sections = a.raw("sections") as string[];

  const art: Record<(typeof steps)[number], ReactNode> = {
    signup: (
      <div className="grid gap-3">
        {[a("email"), a("password")].map((label) => (
          <div key={label} className="text-sm text-muted">{label}<span className="mt-1 block h-10 rounded-lg border border-field" /></div>
        ))}
        <span className={drawnButton}>{a("create")}</span>
      </div>
    ),
    setup: (
      <ol className="grid gap-3">
        {checklist.map((label, i) => (
          <li key={label} className={cn("flex items-center gap-3 text-sm", i === 3 && "font-semibold", i > 3 && "text-muted")}>
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs tabular-nums", i < 3 ? "bg-sky" : "border border-field")}>{i < 3 ? <Check className="size-3.5" /> : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
    ),
    site: (
      <div className="text-sm">
        <p className="flex items-center justify-between">{a("colour")}<span className="rounded-full bg-warn px-2 py-1 text-xs text-warn-ink">{a("draft")}</span></p>
        <div className="mt-3 flex gap-3">
          {swatches.map((key, i) => <span key={key} className={cn("size-7 rounded-full", i === 0 && "ring-2 ring-ink ring-offset-2 ring-offset-paper")} style={{ background: THEME_PRESETS[key].primary }} />)}
        </div>
        <ul className="mt-4 grid gap-2">
          {sections.map((label, i) => (
            <li key={label} className="flex items-center justify-between">
              {label}
              <span className={cn("flex h-5 w-9 items-center rounded-full p-0.5", i === 2 ? "bg-field/50" : "justify-end bg-ink")}><span className="size-4 rounded-full bg-paper" /></span>
            </li>
          ))}
        </ul>
      </div>
    ),
    publish: (
      <div className="grid h-full content-between gap-4">
        <div>
          <span className="rounded-full bg-good px-2 py-1 text-xs text-good-ink">{a("live")}</span>
          <p dir="ltr" className="mt-4 text-xl leading-snug font-semibold rtl:text-end">your-clinic<br />.clinicsy.com</p>
        </div>
        <span className={drawnButton}>{a("publish")}</span>
      </div>
    ),
  };

  return (
    <Section id="how" band="tint">
      <h2 id="how-title" className="home-section">{t("title")}</h2>
      <ol className="mt-12 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((id, i) => {
          const Icon = icons[id];
          return (
            <li key={id}>
              <StepCard
                face={<><Icon className="size-12" strokeWidth={1.25} /><span className="text-5xl font-semibold tabular-nums">{i + 1}</span></>}
                name={<h3 className="text-xl leading-snug font-semibold">{t(`steps.${id}.name`)}</h3>}
              >
                {art[id]}
              </StepCard>
              <p className="mt-5 leading-relaxed text-muted">{withAddress(t(`steps.${id}.text`))}</p>
            </li>
          );
        })}
      </ol>
    </Section>
  );
}
