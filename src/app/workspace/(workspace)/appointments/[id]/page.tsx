import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { DetailPage } from "@/features/clinic-app/appointments/detail-page";
import { inScope } from "@/features/clinic-app/booking";
import { localize, localName } from "@/features/clinic-app/content-i18n";
import { findCurrent, requireCurrent } from "@/features/clinic-app/store";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** العنوان مرجع الموعد، وليس اسم المريض، لأنه يبقى في سجل المتصفح. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, { member, workspace }] = await Promise.all([params, findCurrent()]);
  const a = workspace?.appointments.find((x) => x.id === id);
  return a && member && inScope(member, a) ? { title: a.ref } : {};
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, { created }, { member, workspace }, locale] = await Promise.all([params, searchParams, requireCurrent(), getLocale()]);
  const a = workspace.appointments.find((x) => x.id === id);
  if (!a || !inScope(member, a)) notFound();
  return <DetailPage workspace={localize(workspace, locale)} member={{ ...member, name: localName(member.name, locale) }} appt={a} created={created === "1"} />;
}
