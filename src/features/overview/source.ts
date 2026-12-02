import "server-only";
import { getState } from "@/features/clinics/store";
import type { OverviewData } from "./contract";

/** نفس مصدر صفحة العيادات، حتى لا تختلف الأرقام بين الصفحتين. */
export async function getOverviewData(): Promise<OverviewData> {
  return (await getState()).overview;
}
