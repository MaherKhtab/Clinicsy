import "server-only";
import { cookies } from "next/headers";
import { apSearchValue } from "@/app/app/[clinic]/appointment-input";

/** The appointment search text set by apSearchAction (cookie scoped to this clinic's appointments path). */
export async function readApSearch(): Promise<string> {
  return apSearchValue((await cookies()).get("clinicsy_ap_search")?.value ?? "");
}
