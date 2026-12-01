import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { AlertsPage } from "@/features/platform/security";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("alerts") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <AlertsPage state={state} actor={actor} />;
}
