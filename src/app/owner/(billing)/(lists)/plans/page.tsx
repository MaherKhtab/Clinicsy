import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PlansPage } from "@/features/billing/plans-page";
import { getState } from "@/features/clinics/store";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("billing.nav"))("plans") };
}

export default async function Page() {
  return <PlansPage state={await getState()} />;
}
