import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { randomUUID } from "node:crypto";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { zoneOf } from "@/features/clinic-app/appointments/list-page";
import { NewForm } from "@/features/clinic-app/appointments/new-form";
import { BASE } from "@/features/clinic-app/appointments/query";
import { ZoneNote } from "@/features/clinic-app/appointments/zone-note";
import { MAX_AHEAD } from "@/features/clinic-app/booking";
import { scope } from "@/features/clinic-app/compute";
import { localize } from "@/features/clinic-app/content-i18n";
import { can } from "@/features/clinic-app/contract";
import { requireCurrent } from "@/features/clinic-app/store";
import { addDays } from "@/features/clinic-app/time";
import { dayParam, param } from "@/lib/url";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("appt"))("new") });

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, { member, workspace }, locale, t] = await Promise.all([searchParams, requireCurrent(), getLocale(), getTranslations("appt")]);
  const w = scope(localize(workspace, locale), member);
  const today = w.now.slice(0, 10);
  const max = addDays(today, MAX_AHEAD);
  const doctor = w.doctors.find((d) => d.id === param.parse(params.doctor) && d.hours);
  const day = dayParam.parse(params.day);
  return (
    <div className="@container">
      <Breadcrumbs label={t("list")} parent={{ href: BASE, text: t("title") }} current={t("new")} />
      <h1 className="text-3xl font-semibold">{t("new")}</h1>
      {!can.book(member.role) ? <p className="mt-6 rounded-[20px] bg-paper p-6">{t("form.denied")}</p> : (
        <>
          <ZoneNote zone={w.timeZone} offset={zoneOf(w, today, 720)} />
          <NewForm
            clinicId={w.clinicId} today={today} max={max} notify={w.policy.notify} requestId={randomUUID()}
            branches={w.branches}
            doctors={w.doctors.filter((d) => d.hours).map(({ id, name, branchId }) => ({ id, name, branchId }))}
            services={w.services.filter((s) => s.doctorIds.length).map(({ id, name, duration, doctorIds }) => ({ id, name, duration, doctorIds }))}
            initial={{ branchId: doctor?.branchId ?? (w.branches.length === 1 ? (w.branches[0]?.id ?? "") : ""), doctorId: doctor?.id ?? "", serviceId: "", day: day >= today && day <= max ? day : today }}
          />
        </>
      )}
    </div>
  );
}
