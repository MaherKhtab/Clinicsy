import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { buildBilling } from "@/features/billing/model";
import { SubscriptionPage } from "@/features/billing/subscriptions";
import { getState } from "@/features/clinics/store";

type Props = { params: Promise<{ id: string }> };

async function find(params: Props["params"]) {
  const [{ id }, state] = await Promise.all([params, getState()]);
  return { state, item: buildBilling(state).subscriptions.find((x) => x.id === id) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { item } = await find(params);
  if (!item) return {};
  return { title: (await getTranslations("billing.subscriptions"))("title", { name: item.clinicName }) };
}

export default async function Page({ params }: Props) {
  const { state, item } = await find(params);
  if (!item) notFound();
  return <SubscriptionPage state={state} s={item} />;
}
