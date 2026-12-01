import type { useTranslations } from "next-intl";
import type { Alert } from "./compute";

/** نص التنبيه وخطوة إصلاحه، للجرس ولقسم التنبيهات معاً. */
export function alertText(t: ReturnType<typeof useTranslations<"app">>, a: Alert): { title: string; detail: string } {
  // عزل الاتجاه حتى لا ينقلب اسم لاتيني داخل جملة عربية.
  const iso = (s: string) => `⁨${s}⁩`;
  switch (a.kind) {
    case "hours":
    case "service":
      return { title: t(`alerts.${a.kind}`, { name: iso(a.name) }), detail: t(`alerts.${a.kind}Fix`) };
    case "reminder":
      return { title: t("alerts.reminder", { n: a.count }), detail: t("alerts.reminderFix") };
    case "site":
      return { title: t("alerts.site", { fields: a.missing.map((f) => t(`alerts.fields.${f}`)).join(t("alerts.join")) }), detail: t("alerts.siteFix") };
    case "domain":
      return { title: t(a.failed ? "alerts.domainFailed" : "alerts.domain", { host: iso(a.host) }), detail: t("alerts.domainFix") };
  }
}
