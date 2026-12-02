import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CareRoot } from "@/components/care-root";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("app");
  return { title: { default: t("meta"), template: "%s | Clinicsy" } };
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return <CareRoot>{children}</CareRoot>;
}
