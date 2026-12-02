import "server-only";
import { connection } from "next/server";
import { overviewSchema } from "@/features/overview/contract";
import { demoData, emptyData } from "@/features/overview/demo-data";
import { platformPermissions } from "@/features/platform/contract";
import { permissions, profileSchema, type Actor, type State } from "./contract";
import { createDemoState } from "./demo-state";
import { requirePlatformOwner } from "@/modules/admin/guard";

/**
 * بيانات تجريبية في ذاكرة السيرفر، تعود لأصلها عند إعادة تشغيله.
 * عند الربط تُستبدل getState وgetActor، وتُنفَّذ القواعد نفسها في السيرفر الحقيقي.
 */
const shared = globalThis as typeof globalThis & { clinicsyDemo?: State };

export async function getState(): Promise<State> {
  await connection();
  const mode = process.env.OVERVIEW_DEMO;
  if (mode === "error") throw new Error("Data source failed");
  const state = (shared.clinicsyDemo ??= createDemoState(mode === "empty" ? emptyData : demoData));
  overviewSchema.parse(state.overview);
  for (const p of Object.values(state.profiles)) profileSchema.parse(p);
  return state;
}

/** لا يوجد تسجيل دخول بعد. DEMO_ROLE=viewer يعرض الواجهة بلا صلاحيات إدارية. */
export async function getActor(): Promise<Actor> {
  // Server actions of /owner pass here too: the layout guard alone would not cover a direct POST.
  await requirePlatformOwner();
  return process.env.DEMO_ROLE === "viewer" ? { name: "Demo Viewer", permissions: [] } : { name: "Demo Owner", permissions: [...permissions, ...platformPermissions] };
}
