import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { FeaturesPage } from "@/features/platform/product";
import { param } from "@/lib/url";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("features") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const [state, actor, { plan }] = await Promise.all([getState(), getActor(), searchParams]);
  return <FeaturesPage state={state} actor={actor} planId={param.parse(plan)} />;
}
