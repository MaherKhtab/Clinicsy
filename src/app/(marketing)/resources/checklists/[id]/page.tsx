import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFooter } from "@/features/marketing/home/footer";
import { HomeHeader } from "@/features/marketing/home/header";
import { getCurrentUser } from "@/modules/auth/session";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { ChecklistPage } from "@/features/marketing/resources/checklist-page";
import { findChecklist } from "@/features/marketing/resources/checklists";
import { toLang } from "@/features/marketing/resources/shared";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const c = findChecklist((await params).id);
  if (!c) return {};
  const lang = toLang(await getLocale());
  return { title: `${c.title[lang]} | Clinicsy`, description: c.intro[lang] };
}

/** /resources/checklists/[id]: a printable checklist ("Resource downloads"); header and footer are left off the printout. */
export default async function Checklist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = findChecklist(id);
  if (!c) notFound();
  const [user, nav] = await Promise.all([getCurrentUser(), getTranslations("site.nav")]);
  const url = `${env().APP_URL.replace(/^https?:\/\//, "")}/resources/checklists/${id}`;
  return (
    <>
      <a href="#main" className="sr-only z-50 rounded-xl bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{nav("skip")}</a>
      <div className="print:hidden"><HomeHeader signedIn={Boolean(user)} base="/" /></div>
      <main id="main"><ChecklistPage c={c} url={url} /></main>
      <div className="print:hidden"><HomeFooter base="/" /></div>
    </>
  );
}
