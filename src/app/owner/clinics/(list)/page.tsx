import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ClinicsListPage } from "@/features/clinics/list-page";
import { filtersSchema } from "@/features/clinics/query";
import { getActor, getState } from "@/features/clinics/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("nav"))("clinics.label") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [params, state, actor] = await Promise.all([searchParams, getState(), getActor()]);
  return <ClinicsListPage state={state} filters={filtersSchema.parse({ ...params })} actor={actor} />;
}
