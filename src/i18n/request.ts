import { getRequestConfig } from "next-intl/server";
import { getPrefs } from "@/lib/prefs.server";

// اللغة من cookie وليست من الرابط، حتى يبقى المسار /owner كما في الـ Blueprint.
export default getRequestConfig(async () => {
  const { locale } = await getPrefs();
  const [base, overview, clinics, billing, app, appt, platform, site, legal, faq, partners, testimonials, pricing, contact, solutions, about, services, resources, cookies, notfound, auth, onboarding, pt, mg] = await Promise.all([
    import(`../../messages/${locale}.json`),
    import(`../../messages/overview/${locale}.json`),
    import(`../../messages/clinics/${locale}.json`),
    import(`../../messages/billing/${locale}.json`),
    import(`../../messages/app/${locale}.json`),
    import(`../../messages/appt/${locale}.json`),
    import(`../../messages/platform/${locale}.json`),
    import(`../../messages/site/${locale}.json`),
    import(`../../messages/legal/${locale}.json`),
    import(`../../messages/faq/${locale}.json`),
    import(`../../messages/partners/${locale}.json`),
    import(`../../messages/testimonials/${locale}.json`),
    import(`../../messages/pricing/${locale}.json`),
    import(`../../messages/contact/${locale}.json`),
    import(`../../messages/solutions/${locale}.json`),
    import(`../../messages/about/${locale}.json`),
    import(`../../messages/services/${locale}.json`),
    import(`../../messages/resources/${locale}.json`),
    import(`../../messages/cookies/${locale}.json`),
    import(`../../messages/notfound/${locale}.json`),
    import(`../../messages/auth/${locale}.json`),
    import(`../../messages/onboarding/${locale}.json`),
    import(`../../messages/pt/${locale}.json`),
    import(`../../messages/mg/${locale}.json`),
  ]);
  return { locale, timeZone: "Europe/Berlin", messages: { ...base.default, overview: overview.default, clinics: clinics.default, billing: billing.default, app: app.default, appt: appt.default, platform: platform.default, site: site.default, legal: legal.default, faq: faq.default, partners: partners.default, testimonials: testimonials.default, pricing: pricing.default, contact: contact.default, solutions: solutions.default, about: about.default, services: services.default, resources: resources.default, cookies: cookies.default, notfound: notfound.default, auth: auth.default, onboarding: onboarding.default, pt: pt.default, mg: mg.default } };
});
