import "server-only";
import { cookies } from "next/headers";
import { apSearchValue } from "@/app/app/[clinic]/appointment-input";

/** The patient search text set by ptSearchAction (cookie scoped to this clinic's patients pages). */
export async function readPtSearch(): Promise<string> {
  return apSearchValue((await cookies()).get("clinicsy_pt_search")?.value ?? "");
}
