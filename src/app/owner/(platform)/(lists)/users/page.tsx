import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { UsersPage } from "@/features/platform/users";
import { userFilters } from "@/features/platform/query";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("users") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [state, actor, params] = await Promise.all([getState(), getActor(), searchParams]);
  return <UsersPage state={state} actor={actor} filters={userFilters.parse({ ...params })} />;
}
