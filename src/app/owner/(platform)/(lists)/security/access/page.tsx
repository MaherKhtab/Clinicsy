import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { AccessPage } from "@/features/platform/security";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("access") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <AccessPage state={state} actor={actor} />;
}
