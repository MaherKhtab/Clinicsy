import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ListPage } from "@/features/clinic-app/appointments/list-page";
import { listQuery } from "@/features/clinic-app/appointments/query";
import { localize } from "@/features/clinic-app/content-i18n";
import { getSearch, requireCurrent } from "@/features/clinic-app/store";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("appt"))("title") });

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, { member, workspace }, locale] = await Promise.all([searchParams, requireCurrent(), getLocale()]);
  return <ListPage workspace={localize(workspace, locale)} member={member} query={listQuery.parse(params)} search={await getSearch(member.clinicId)} />;
}
