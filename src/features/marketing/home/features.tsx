import { BellRing, CalendarCheck2, ChartColumn, Globe, Mail, Stethoscope, Users } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Heading, Line, Screen, panel } from "./ui";

/** 4. Main features: website, bookings, doctors, reminders, statistics. Each card shows a piece of the real screen. */
export async function Features() {
  const [t, s, locale] = await Promise.all([getTranslations("site.features"), getTranslations("site.sample"), getLocale()]);
  const week = t.raw("art.week") as string[];

  const website = (
    <div className={cn(panel, "w-full max-w-xs p-3")}>
      <div className="flex gap-1">
        {(["ar", "de", "en"] as const).map((l) => (
          <span key={l} className={cn("grid h-6 min-w-8 place-items-center rounded-full px-2 text-[11px]", l === locale ? "bg-primary text-on-primary" : "bg-ground text-muted")}>{l === "ar" ? "ع" : l.toUpperCase()}</span>
        ))}
      </div>
      <Line w="75%" className="mt-3 h-2.5 bg-field/60" />
      <Line w="92%" className="mt-2" />
      <span className="mt-3 block h-6 w-20 rounded-md bg-primary" />
    </div>
  );

  const slots = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30"];
  const booking = (
    <div dir="ltr" className={cn(panel, "grid w-full max-w-xs grid-cols-3 gap-1.5 p-3")}>
      {slots.map((x) => (
        <span key={x} className={cn("rounded-lg border py-1.5 text-center text-xs tabular-nums", x === "10:30" ? "border-primary bg-primary text-on-primary" : x === "09:30" ? "border-transparent bg-ground text-muted line-through" : "border-line")}>{x}</span>
      ))}
    </div>
  );

  const doctors = (
    <ul className={cn(panel, "grid w-full max-w-xs gap-2 p-3")}>
      {[[s("doctor"), "8%", "70%"], [s("doctor2"), "30%", "60%"]].map(([name, from, width]) => (
        <li key={name} className="flex items-center gap-2.5">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sky text-primary"><Stethoscope className="size-3.5" /></span>
          <span className="w-24 truncate text-xs">{name}</span>
          <span className="relative h-2 flex-1 rounded-full bg-ground"><span className="absolute inset-y-0 rounded-full bg-primary" style={{ insetInlineStart: from, width }} /></span>
        </li>
      ))}
    </ul>
  );

  const reminders = (
    <div className={cn(panel, "w-full max-w-xs p-3")}>
      <p className="flex items-center gap-2 text-xs"><Mail className="size-4 text-primary" />{t("art.reminder")} <span dir="ltr" className="font-semibold tabular-nums">10:30</span></p>
      <div className="mt-3 grid grid-cols-2 gap-1.5 text-center text-[11px]">
        <span className="rounded-md border border-field py-1.5">{t("art.cancel")}</span>
        <span className="rounded-md bg-primary py-1.5 text-on-primary">{t("art.move")}</span>
      </div>
    </div>
  );

  const bars = [55, 80, 45, 90, 70, 30];
  const stats = (
    <div className={cn(panel, "flex h-28 w-full max-w-xs items-end gap-2 p-3")}>
      {bars.map((h, i) => (
        <span key={i} className="flex flex-1 flex-col items-center gap-1">
          <span className={cn("w-full rounded-md", i === 3 ? "bg-primary" : "bg-line")} style={{ height: `${h * 0.6}px` }} />
          <span className="text-[10px] text-muted">{week[i]}</span>
        </span>
      ))}
    </div>
  );

  const cards: { id: string; icon: typeof Globe; art: ReactNode; span: string }[] = [
    { id: "website", icon: Globe, art: website, span: "md:col-span-3" },
    { id: "booking", icon: CalendarCheck2, art: booking, span: "md:col-span-3" },
    { id: "doctors", icon: Users, art: doctors, span: "md:col-span-2" },
    { id: "reminders", icon: BellRing, art: reminders, span: "md:col-span-2" },
    { id: "stats", icon: ChartColumn, art: stats, span: "md:col-span-2" },
  ];

  return (
    <Screen id="features">
      <Heading id="features" title={t("title")} />
      <ul className="mt-8 grid gap-5 md:grid-cols-6">
        {cards.map(({ id, icon: Icon, art, span }) => (
          <li key={id} className={cn("flex flex-col rounded-3xl border border-line bg-paper p-5", span)}>
            <div aria-hidden="true" className="grid h-32 place-items-center rounded-2xl bg-sky/55 p-4">{art}</div>
            <h3 className="mt-4 flex items-center gap-2 text-lg font-semibold"><Icon className="size-5 text-primary" aria-hidden="true" />{t(`items.${id}.name`)}</h3>
            <p className="mt-1.5 max-w-[48ch] leading-relaxed text-muted">{t(`items.${id}.text`)}</p>
          </li>
        ))}
      </ul>
    </Screen>
  );
}
