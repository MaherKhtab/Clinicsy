import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { TicketsPage } from "@/features/platform/support";
import { ticketFilters } from "@/features/platform/query";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("platform.nav"))("support") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [state, actor, params] = await Promise.all([getState(), getActor(), searchParams]);
  return <TicketsPage state={state} actor={actor} filters={ticketFilters.parse({ ...params })} />;
}
