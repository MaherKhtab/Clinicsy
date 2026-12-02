import { rangeSchema } from "@/features/overview/contract";
import { OverviewPage } from "@/features/overview/overview-page";
import { getOverviewData } from "@/features/overview/source";

export default async function Page({ searchParams }: { searchParams: Promise<{ range?: string | string[] }> }) {
  const [{ range }, data] = await Promise.all([searchParams, getOverviewData()]);
  return <OverviewPage data={data} range={rangeSchema.parse(range)} />;
}
