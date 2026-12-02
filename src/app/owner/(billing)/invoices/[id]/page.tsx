import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildBilling } from "@/features/billing/model";
import { InvoicePage } from "@/features/billing/invoices";
import { getState } from "@/features/clinics/store";

type Props = { params: Promise<{ id: string }> };

async function find(params: Props["params"]) {
  const [{ id }, state] = await Promise.all([params, getState()]);
  return { state, item: buildBilling(state).invoices.find((x) => x.id === id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { item } = await find(params);
  if (!item) return {};
  return { title: (await getTranslations("billing.invoices"))("title", { number: item.number }) };
}

export default async function Page({ params }: Props) {
  const { state, item } = await find(params);
  if (!item) notFound();
  return <InvoicePage state={state} invoice={item} />;
}
