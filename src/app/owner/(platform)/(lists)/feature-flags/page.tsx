import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { FlagsPage } from "@/features/platform/product";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("flags") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <FlagsPage state={state} actor={actor} />;
}
