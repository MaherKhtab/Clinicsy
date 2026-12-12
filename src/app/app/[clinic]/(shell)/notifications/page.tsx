import { pageContext } from "@/app/app/[clinic]/_page";
import { ComingSoon } from "../coming-soon";

export default async function NotificationsPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { t } = await pageContext(params);
  return <ComingSoon title={t("side.notifications")} text={t("side.soon")} />;
}
