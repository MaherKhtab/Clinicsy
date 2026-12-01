import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { RepliesPage } from "@/features/platform/support";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("replies") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <RepliesPage state={state} actor={actor} />;
}
