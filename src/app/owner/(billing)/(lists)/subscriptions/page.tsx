import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SubscriptionsPage } from "@/features/billing/subscriptions";
import { subscriptionFilters } from "@/features/billing/query";
import { getState } from "@/features/clinics/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("billing.nav"))("subscriptions") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [params, state] = await Promise.all([searchParams, getState()]);
  return <SubscriptionsPage state={state} filters={subscriptionFilters.parse({ ...params })} />;
}
