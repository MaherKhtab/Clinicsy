import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getActor, getState } from "@/features/clinics/store";
import { settingTabs, type SettingTab } from "@/features/platform/contract";
import { SettingsPage } from "@/features/platform/settings";

type Props = { params: Promise<{ tab?: string[] }> };

/** أول تبويب رابطه /owner/settings وحده، فلا يوجد رابطان للصفحة نفسها. */
async function find(params: Props["params"]): Promise<SettingTab | undefined> {
  const { tab = [] } = await params;
  if (!tab.length) return settingTabs[0];
  return tab.length === 1 ? settingTabs.slice(1).find((t) => t === tab[0]) : undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tab = await find(params);
  return tab ? { title: (await getTranslations("platform.nav"))(tab) } : {};
}

export default async function Page({ params }: Props) {
  const tab = await find(params);
  if (!tab) notFound();
  const [state, actor] = await Promise.all([getState(), getActor()]);
  return <SettingsPage state={state} actor={actor} tab={tab} />;
}
