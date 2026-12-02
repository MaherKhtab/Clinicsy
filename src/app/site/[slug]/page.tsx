import { notFound } from "next/navigation";
import { getClinicBySlug } from "@/modules/clinics/service";
import { renderSite } from "./_render";

export const dynamic = "force-dynamic";

export default async function SitePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string; preview?: string }> }) {
  const { slug } = await params;
  const clinic = await getClinicBySlug(slug);
  if (!clinic) notFound();
  return renderSite(clinic.id, `/site/${slug}`, await searchParams);
}
