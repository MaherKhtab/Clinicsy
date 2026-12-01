import { getRequestConfig } from "next-intl/server";
import { getPrefs } from "@/lib/prefs.server";

// اللغة من cookie وليست من الرابط، حتى يبقى المسار /owner كما في الـ Blueprint.
export default getRequestConfig(async () => {
  const { locale } = await getPrefs();
  const [base, overview, clinics, billing, app, appt, platform] = await Promise.all([
    import(`../../messages/${locale}.json`),
    import(`../../messages/overview/${locale}.json`),
    import(`../../messages/clinics/${locale}.json`),
    import(`../../messages/billing/${locale}.json`),
    import(`../../messages/app/${locale}.json`),
    import(`../../messages/appt/${locale}.json`),
    import(`../../messages/platform/${locale}.json`),
  ]);
  return { locale, timeZone: "Europe/Berlin", messages: { ...base.default, overview: overview.default, clinics: clinics.default, billing: billing.default, app: app.default, appt: appt.default, platform: platform.default } };
});
