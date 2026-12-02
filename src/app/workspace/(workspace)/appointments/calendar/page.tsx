import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { button } from "@/components/ui/button";
import { zoneOf } from "@/features/clinic-app/appointments/list-page";
import { BASE } from "@/features/clinic-app/appointments/query";
import { ZoneNote } from "@/features/clinic-app/appointments/zone-note";
import { scope } from "@/features/clinic-app/compute";
import { localize } from "@/features/clinic-app/content-i18n";
import { can } from "@/features/clinic-app/contract";
import { CalendarPanel } from "@/features/clinic-app/dashboard/calendar";
import { dashboardQuery } from "@/features/clinic-app/query";
import { requireCurrent } from "@/features/clinic-app/store";
import { dayFormat } from "@/features/clinic-app/time";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("appt"))("calendar") });

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, { member, workspace }, locale, t] = await Promise.all([searchParams, requireCurrent(), getLocale(), getTranslations("appt")]);
  const w = scope(localize(workspace, locale), member);
  const query = dashboardQuery.parse(params);
  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-3xl font-semibold">{t("calendar")}</h1>
          <ZoneNote zone={w.timeZone} offset={zoneOf(w, query.date || w.now.slice(0, 10), 720)} />
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Link href={BASE} className={button("quiet", "grow rounded-full")}>{t("list")}</Link>
          {can.book(member.role) && <Link href={`${BASE}/new`} className={button("primary", "grow rounded-full")}><Plus aria-hidden className="size-5" />{t("new")}</Link>}
        </div>
      </header>
      <CalendarPanel w={w} query={query} f={dayFormat(locale)} base={`${BASE}/calendar`} book={can.book(member.role)} />
    </>
  );
}
