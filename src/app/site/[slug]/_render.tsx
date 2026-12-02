import "server-only";
import { notFound } from "next/navigation";
import { ClinicSite, resolveSiteLocale } from "@/components/site/clinic-site";
import { PublicBooking } from "@/components/site/public-booking";
import { getPublicSite } from "@/modules/website/service";
import { getCurrentUser } from "@/modules/auth/session";
import { loadClinicContextById } from "@/modules/rbac/context";
import { can } from "@/modules/rbac/policy";
import { THEME_PRESETS } from "@/modules/website/sections";
import { INTL_LOCALE, translate } from "@/lib/i18n/dictionaries";
import { localDate } from "@/lib/time";

/** Draft preview is only for members with website.edit, verified server-side. */
async function previewContext(clinicId: string) {
  const user = await getCurrentUser();
  if (!user) return undefined;
  try {
    const ctx = await loadClinicContextById(user.id, clinicId);
    return can(ctx, "website.edit") ? ctx : undefined;
  } catch {
    return undefined;
  }
}

export async function renderSite(clinicId: string, basePath: string, sp: { lang?: string; preview?: string }) {
  const preview = sp.preview ? await previewContext(clinicId) : undefined;
  const site = await getPublicSite(clinicId, { preview });
  if (!site) notFound();
  if (!site.snapshot) {
    return <div className="flex min-h-screen items-center justify-center p-6 text-slate-600">{translate("de", "public.notPublished")} · {translate("en", "public.notPublished")}</div>;
  }
  const locale = resolveSiteLocale(sp.lang, site.snapshot.enabledLocales, site.snapshot.defaultLocale);
  return <ClinicSite site={site} locale={locale} basePath={basePath} preview={Boolean(preview)} />;
}

export async function renderBooking(clinicId: string, basePath: string, sp: { lang?: string; service?: string }) {
  const site = await getPublicSite(clinicId);
  if (!site?.snapshot || !site.catalogue) notFound();
  const locale = resolveSiteLocale(sp.lang, site.snapshot.enabledLocales, site.snapshot.defaultLocale);
  const t = (k: Parameters<typeof translate>[1]) => translate(locale, k);
  const theme = THEME_PRESETS[site.snapshot.theme.preset] ?? THEME_PRESETS.teal;
  const services = site.catalogue.services.filter((s) => s.doctorIds.length > 0);
  return (
    <div lang={locale} dir={locale === "ar" ? "rtl" : "ltr"} className="min-h-screen bg-slate-50">
      <header className="bg-white px-6 py-4 shadow-sm"><a href={`${basePath}?lang=${locale}`} className="text-lg font-semibold" style={{ color: theme.primary }}>{site.clinic.name}</a></header>
      <main className="mx-auto max-w-3xl p-6">
        <h1 className="mb-4 text-2xl font-semibold">{t("public.book")}</h1>
        {services.length === 0 || site.catalogue.branches.length === 0 ? <p>{t("appt.noSlots")}</p> : (
          <PublicBooking
            slug={site.clinic.slug}
            branches={site.catalogue.branches.map((b) => ({ id: b.id, name: b.name, timezone: b.timezone }))}
            services={services.map((s) => ({ id: s.id, name: s.name, durationMinutes: s.durationMinutes, doctorIds: s.doctorIds }))}
            doctors={site.catalogue.doctors.map((d) => ({ id: d.id, displayName: `${d.title ? `${d.title} ` : ""}${d.displayName}` }))}
            initialServiceId={sp.service}
            initialDate={localDate(new Date(), site.catalogue.branches[0]!.timezone)}
            intlLocale={INTL_LOCALE[locale]}
            locale={locale}
            primary={theme.primary}
            t={{
              chooseService: t("public.chooseService"), doctor: t("appt.doctor"), anyDoctor: t("appt.anyDoctor"), branch: t("appt.branch"),
              date: t("public.chooseDate"), slots: t("appt.slots"), loading: t("common.loading"), noSlots: t("appt.noSlots"), error: t("state.error"),
              details: t("public.yourDetails"), fullName: t("auth.fullName"), email: t("common.email"), phone: t("common.phone"), note: t("appt.note"),
              consent: t("public.consent"), marketing: t("public.marketing"), book: t("appt.book"), booked: t("public.booked"),
              bookedHint: t("public.bookedHint"), manage: t("public.manage"), slotTaken: t("error.SLOT_UNAVAILABLE"),
            }}
          />
        )}
      </main>
    </div>
  );
}
