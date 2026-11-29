import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { resolveClinicIdByHost } from "@/modules/website/service";
import { renderSite } from "@/app/site/[slug]/_render";

export const dynamic = "force-dynamic";

/** Custom-domain entry (reached via middleware rewrite). Only VERIFIED domains resolve. */
export default async function DomainSite({ params, searchParams }: { params: Promise<{ host: string }>; searchParams: Promise<{ lang?: string }> }) {
  const host = decodeURIComponent((await params).host);
  const clinicId = await resolveClinicIdByHost(host, env().ROOT_DOMAIN);
  if (!clinicId) notFound();
  return renderSite(clinicId, "", { lang: (await searchParams).lang });
}
