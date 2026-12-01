import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { TemplatePage } from "@/features/platform/product";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.templates"))("add") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <TemplatePage state={state} actor={actor} />;
}
