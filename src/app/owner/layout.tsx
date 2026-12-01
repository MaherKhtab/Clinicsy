import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { CareRoot } from "@/components/care-root";
import { OwnerShell } from "@/features/owner-shell/owner-shell";
import { requirePlatformOwner } from "@/modules/admin/guard";
import { getPrefs } from "@/lib/prefs.server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return { title: { default: t("title"), template: "%s | Clinicsy" } };
}

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  await requirePlatformOwner();
  const { sidebar } = await getPrefs();
  return (
    <CareRoot>
      <OwnerShell initialCollapsed={sidebar === "collapsed"}>{children}</OwnerShell>
    </CareRoot>
  );
}
