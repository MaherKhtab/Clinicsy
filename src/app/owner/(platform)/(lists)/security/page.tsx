import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { LogPage } from "@/features/platform/security";
import { logFilters } from "@/features/platform/query";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("log") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [state, actor, params] = await Promise.all([getState(), getActor(), searchParams]);
  return <LogPage state={state} actor={actor} filters={logFilters.parse({ ...params })} />;
}
