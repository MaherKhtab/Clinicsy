import { notFound } from "next/navigation";
import { getClinicBySlug } from "@/modules/clinics/service";
import { renderBooking } from "../_render";

export const dynamic = "force-dynamic";

export default async function BookPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string; service?: string }> }) {
  const { slug } = await params;
  const clinic = await getClinicBySlug(slug);
  if (!clinic) notFound();
  return renderBooking(clinic.id, `/site/${slug}`, await searchParams);
}
