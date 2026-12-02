import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { InvoicesPage } from "@/features/billing/invoices";
import { invoiceFilters } from "@/features/billing/query";
import { getState } from "@/features/clinics/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("billing.nav"))("invoices") };
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [params, state] = await Promise.all([searchParams, getState()]);
  return <InvoicesPage state={state} filters={invoiceFilters.parse({ ...params })} />;
}
