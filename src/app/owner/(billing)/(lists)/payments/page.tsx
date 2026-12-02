import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PaymentsPage } from "@/features/billing/payments-page";
import { paymentFilters } from "@/features/billing/query";
import { getState } from "@/features/clinics/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("billing.nav"))("payments") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [params, state] = await Promise.all([searchParams, getState()]);
  return <PaymentsPage state={state} filters={paymentFilters.parse({ ...params })} />;
}
