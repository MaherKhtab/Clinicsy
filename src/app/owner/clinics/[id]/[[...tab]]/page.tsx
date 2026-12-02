import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ClinicDetailPage } from "@/features/clinics/detail-page";
import { getActor, getState } from "@/features/clinics/store";
import { isTab } from "@/features/clinics/tabs";

type Props = { params: Promise<{ id: string; tab?: string[] }>; searchParams: Promise<{ created?: string }> };

async function find(params: Props["params"]) {
  const { id, tab = [] } = await params;
  const name = tab[0] ?? "overview";
  const state = await getState();
  const clinic = state.overview.clinics.find((c) => c.id === id);
  return clinic && tab.length <= 1 && tab[0] !== "overview" && isTab(name) ? { state, clinic, tab: name } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  if (!found) return {};
  return { title: `${found.clinic.name}, ${(await getTranslations("clinics.tab"))(found.tab)}` };
}

export default async function Page({ params, searchParams }: Props) {
  const [found, actor, { created }] = await Promise.all([find(params), getActor(), searchParams]);
  if (!found) notFound();
  return <ClinicDetailPage state={found.state} id={found.clinic.id} tab={found.tab} actor={actor} created={created === "1"} />;
}
