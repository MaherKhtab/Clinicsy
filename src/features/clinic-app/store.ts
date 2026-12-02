import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getState } from "@/features/clinics/store";
import { load } from "./db";
import { demoUser, memberships } from "./demo";

export const CLINIC_COOKIE = "clinic";
export const SEARCH_COOKIE = "appt_q";

/** لا تسجيل دخول بعد: مستخدم تجريبي واحد. الربط الحقيقي يستبدل getMemberships وملف db.ts. */
export async function getMemberships() {
  const { overview, profiles } = await getState();
  return memberships.flatMap((m) => {
    const clinic = overview.clinics.find((c) => c.id === m.clinicId);
    if (!clinic || profiles[m.clinicId]?.account !== "active") return [];
    const planId = overview.subscriptions.find((s) => s.clinicId === m.clinicId)?.planId;
    return [{ ...m, name: clinic.name, city: clinic.city, planId, plan: overview.plans.find((p) => p.id === planId)?.name ?? "" }];
  });
}
export type Membership = Awaited<ReturnType<typeof getMemberships>>[number];

/** العيادة من الـ cookie، ولا تُقبل إلا إن كان المستخدم عضواً فيها. */
export async function findCurrent() {
  const list = await getMemberships();
  const wanted = (await cookies()).get(CLINIC_COOKIE)?.value;
  const member = list.find((m) => m.clinicId === wanted) ?? (list.length === 1 ? list[0] : undefined);
  return { user: demoUser, list, member, workspace: member && load(member.clinicId) };
}

export async function requireCurrent() {
  const { user, list, member, workspace } = await findCurrent();
  if (!member || !workspace) redirect("/workspace");
  return { user, list, member, workspace };
}

/** نص البحث محصور بعيادته، فلا ينتقل إلى عيادة أخرى. */
export async function getSearch(clinicId: string) {
  try {
    const [owner, q] = JSON.parse((await cookies()).get(SEARCH_COOKIE)?.value ?? "") as string[];
    return owner === clinicId && typeof q === "string" ? q : "";
  } catch {
    return "";
  }
}