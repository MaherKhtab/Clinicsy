import { DashboardPage } from "@/features/clinic-app/dashboard/dashboard-page";
import { getLocale } from "next-intl/server";
import { localize, localName } from "@/features/clinic-app/content-i18n";
import { dashboardQuery } from "@/features/clinic-app/query";
import { requireCurrent } from "@/features/clinic-app/store";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, { user, member, workspace }, locale] = await Promise.all([searchParams, requireCurrent(), getLocale()]);
  return <DashboardPage workspace={localize(workspace, locale)} member={{ ...member, name: localName(member.name, locale) }} user={user.name} query={dashboardQuery.parse(params)} />;
}
