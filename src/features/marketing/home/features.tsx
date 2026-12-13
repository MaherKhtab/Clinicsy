import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { localeNames, locales } from "@/i18n/config";
import { cn } from "@/lib/utils";
import { Slot, SlotJourney } from "./slot";
import { Heading, Section, drawnButton, panel } from "./ui";

/** 2. Main features, one row each: its name, what it does, and the piece of the interface that does it. */
export async function Features() {
  const [t, s, locale] = await Promise.all([getTranslations("site.features"), getTranslations("site.sample"), getLocale()]);
  const week = t.raw("art.week") as string[];
  const bars = [55, 80, 45, 90, 70, 30];
  const slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"];

  // The same four visits as the hero's dashboard: [minutes after 09:00, length, is it the 10:30 one].
  const days: { doctor: string; visits: [number, number, boolean?][] }[] = [
    { doctor: s("doctor"), visits: [[0, 20], [90, 60, true]] },
    { doctor: s("doctor2"), visits: [[30, 45], [135, 30]] },
  ];

  const art: Record<string, ReactNode> = {
    website: (
      <ul className={cn(panel, "grid grid-cols-3 divide-x divide-line overflow-hidden text-center text-sm")}>
        {locales.map((l) => <li key={l} lang={l} className={cn("py-4", l === locale ? "bg-sky font-medium" : "text-muted")}>{localeNames[l]}</li>)}
      </ul>
    ),
    booking: (
      <div className="grid grid-cols-3 gap-2">
        {slots.map((x) => x === "10:30" ? <Slot key={x} row="booking" className="py-2 text-sm" /> : (
          <span key={x} className={cn("rounded-lg border py-2 text-center text-sm tabular-nums", x === "09:30" ? "border-transparent text-muted line-through" : "border-field bg-paper")}>{x}</span>
        ))}
      </div>
    ),
    doctors: (
      <div className="grid gap-y-2 text-sm">
        <div className="grid grid-cols-3 text-xs text-muted tabular-nums">
          {["09:00", "10:00", "11:00"].map((h) => <span key={h} className="border-s border-field ps-1">{h}</span>)}
        </div>
        {days.map(({ doctor, visits }) => (
          <div key={doctor}>
            <p>{doctor}</p>
            <div className="relative mt-1 h-7 rounded-lg bg-sky/60">
              {visits.map(([at, minutes, isSlot]) => (
                <span key={at} className={cn("absolute inset-y-0 rounded-lg", !isSlot && "bg-field/60")} style={{ insetInlineStart: `${(at / 180) * 100}%`, width: `${(minutes / 180) * 100}%` }}>
                  {isSlot && <Slot row="doctors" className="h-full text-xs" />}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    ),
    reminders: (
      <div className={cn(panel, "p-4 text-sm")}>
        <p>{t("art.reminder")} <Slot row="reminders" className="ms-1 inline-grid px-2 py-1" /></p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center">
          <span className={drawnButton}>{t("art.cancel")}</span>
          <span className={drawnButton}>{t("art.move")}</span>
        </div>
      </div>
    ),
    stats: (
      <div className="flex items-end gap-2">
        {bars.map((h, i) => (
          <span key={week[i]} className="grid flex-1 gap-2 text-center text-xs text-muted">
            <span className={cn("rounded-sm", i === 3 ? "bg-field" : "bg-field/40")} style={{ height: `${h * 0.8}px` }} />
            {week[i]}
          </span>
        ))}
      </div>
    ),
  };

  return (
    <Section id="features">
      <Heading id="features" title={t("title")} />
      <SlotJourney className="mt-12 border-t border-line">
        {["booking", "website", "doctors", "reminders", "stats"].map((id) => (
          <li key={id} data-slot-row={["booking", "doctors", "reminders"].includes(id) ? id : undefined} className="grid items-center gap-x-12 gap-y-4 border-b border-line py-8 md:grid-cols-2 lg:grid-cols-[3fr_5fr_4fr]">
            <h3 className="home-title">{t(`items.${id}.name`)}</h3>
            <p className="max-w-[46ch] text-lg leading-relaxed text-muted md:row-start-2 lg:row-start-auto">{t(`items.${id}.text`)}</p>
            <div aria-hidden="true" className="w-full max-w-sm md:row-span-2 lg:row-span-1 lg:max-w-none">{art[id]}</div>
          </li>
        ))}
      </SlotJourney>
    </Section>
  );
}
