import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { TemplatesPage } from "@/features/platform/product";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("templates") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <TemplatesPage state={state} actor={actor} />;
}
