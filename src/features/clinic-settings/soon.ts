import type { SoonSpec } from "@/features/clinic-website/soon";
import type { SettingsSectionId } from "./registry";

/** Disabled previews of settings that have no backend yet (labels: cs.f.<key>, button: cs.btn.<button>). */
export const SETTINGS_SOON: Partial<Record<SettingsSectionId | "logo" | "format" | "maintenance" | "report" | "billingDetails", SoonSpec>> = {
  social: {
    fields: [
      { key: "facebook", kind: "text", ltr: true, placeholder: "https://facebook.com/…" },
      { key: "instagram", kind: "text", ltr: true, placeholder: "https://instagram.com/…" },
      { key: "linkedin", kind: "text", ltr: true, placeholder: "https://linkedin.com/company/…" },
      { key: "youtube", kind: "text", ltr: true, placeholder: "https://youtube.com/@…" },
      { key: "tiktok", kind: "text", ltr: true, placeholder: "https://tiktok.com/@…" },
      { key: "whatsapp", kind: "text", ltr: true, placeholder: "+49 …" },
      { key: "showInFooter", kind: "toggle" },
    ],
    button: "save",
  },
  cookies: {
    fields: [
      { key: "bannerOn", kind: "toggle" },
      { key: "bannerPosition", kind: "select" },
      { key: "policyUrl", kind: "text", ltr: true, placeholder: "/datenschutz" },
      { key: "bannerText", kind: "textarea" },
      { key: "catStats", kind: "toggle" },
      { key: "catMarketing", kind: "toggle" },
    ],
    button: "save",
  },
  privacy: {
    fields: [
      { key: "retention", kind: "select" },
      { key: "dpoEmail", kind: "text", ltr: true, placeholder: "datenschutz@…" },
      { key: "marketingOptIn", kind: "toggle" },
      { key: "policyText", kind: "textarea" },
      { key: "avv", kind: "file" },
    ],
    button: "save",
  },
  payments: {
    fields: [
      { key: "payPeriod", kind: "select" }, { key: "payStatus", kind: "select" }, { key: "payMethod", kind: "select" },
      { key: "paySearch", kind: "text" },
    ],
    button: "export",
  },
  checkout: {
    fields: [
      { key: "onlinePay", kind: "toggle" },
      { key: "depositType", kind: "select" }, { key: "depositAmount", kind: "text", ltr: true, placeholder: "20" },
      { key: "payCard", kind: "toggle" }, { key: "paySepa", kind: "toggle" }, { key: "payPaypal", kind: "toggle" },
      { key: "refundPolicy", kind: "textarea" },
    ],
    button: "connectStripe",
  },
  customers: {
    fields: [
      { key: "accountsOn", kind: "toggle" }, { key: "accountRequired", kind: "toggle" }, { key: "selfManage", kind: "toggle" },
      { key: "loginMethod", kind: "select" }, { key: "welcomeText", kind: "textarea" },
    ],
    button: "save",
  },
  billingDetails: {
    fields: [
      { key: "billName", kind: "text" }, { key: "vatId", kind: "text", ltr: true, placeholder: "DE123456789" },
      { key: "billEmail", kind: "text", ltr: true, placeholder: "rechnung@…" }, { key: "billAddress", kind: "textarea" },
    ],
    button: "save",
  },
  logo: { fields: [{ key: "logo", kind: "file" }], button: "upload" },
  format: { fields: [{ key: "dateFormat", kind: "select" }, { key: "timeFormat", kind: "select" }, { key: "weekStart", kind: "select" }], button: "save" },
  maintenance: { fields: [{ key: "maintenanceOn", kind: "toggle" }, { key: "maintenanceText", kind: "textarea" }], button: "save" },
  report: { fields: [{ key: "reportKind", kind: "select" }, { key: "reportPage", kind: "text", ltr: true, placeholder: "/app/…" }, { key: "reportText", kind: "textarea" }, { key: "reportShot", kind: "file" }], button: "send" },
};
