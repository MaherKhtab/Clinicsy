import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { RolesPage } from "@/features/platform/users";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("roles") };
}

export default async function Page() {
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <RolesPage state={state} actor={actor} />;
}
