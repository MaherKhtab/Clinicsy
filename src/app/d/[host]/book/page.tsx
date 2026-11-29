import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { resolveClinicIdByHost } from "@/modules/website/service";
import { renderBooking } from "@/app/site/[slug]/_render";

export const dynamic = "force-dynamic";

export default async function DomainBook({ params, searchParams }: { params: Promise<{ host: string }>; searchParams: Promise<{ lang?: string; service?: string }> }) {
  const host = decodeURIComponent((await params).host);
  const clinicId = await resolveClinicIdByHost(host, env().ROOT_DOMAIN);
  if (!clinicId) notFound();
  return renderBooking(clinicId, "", await searchParams);
}
