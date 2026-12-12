import { pageContext } from "@/app/app/[clinic]/_page";
import { ComingSoon } from "../coming-soon";

export default async function HoursPage({ params }: { params: Promise<{ clinic: string }> }) {
  const { t } = await pageContext(params);
  return <ComingSoon title={t("side.hours")} text={t("side.soon")} />;
}
