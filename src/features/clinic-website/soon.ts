import type { SiteSectionId } from "./registry";

/** Disabled preview of a section that has no backend yet: the fields it will have and its main button. */
export type SoonField = { key: string; kind: "text" | "textarea" | "toggle" | "select" | "file"; ltr?: boolean; placeholder?: string };
export type SoonSpec = { fields: SoonField[]; button: string };

export const SOON: Partial<Record<SiteSectionId, SoonSpec>> = {
  pages: { fields: [{ key: "pageTitle", kind: "text" }, { key: "pageSlug", kind: "text", ltr: true, placeholder: "/about" }, { key: "inMenu", kind: "toggle" }], button: "newPage" },
  navigation: { fields: [{ key: "linkLabel", kind: "text" }, { key: "linkTarget", kind: "select" }], button: "addLink" },
  media: { fields: [{ key: "upload", kind: "file" }, { key: "altText", kind: "text" }], button: "upload" },
  blog: { fields: [{ key: "postTitle", kind: "text" }, { key: "postCategory", kind: "select" }, { key: "postBody", kind: "textarea" }], button: "newPost" },
  header: { fields: [{ key: "logo", kind: "file" }, { key: "headerCta", kind: "text" }, { key: "footerText", kind: "textarea" }, { key: "socialLinks", kind: "text", ltr: true, placeholder: "https://instagram.com/…" }], button: "save" },
  departments: { fields: [{ key: "deptName", kind: "text" }, { key: "deptHead", kind: "select" }, { key: "deptDesc", kind: "textarea" }], button: "add" },
  facilities: { fields: [{ key: "facilityName", kind: "text" }, { key: "facilityPhoto", kind: "file" }, { key: "facilityDesc", kind: "textarea" }], button: "add" },
  seo: { fields: [{ key: "siteTitle", kind: "text" }, { key: "keywords", kind: "text" }, { key: "siteDesc", kind: "textarea" }], button: "save" },
  meta: { fields: [{ key: "ogTitle", kind: "text" }, { key: "twitterCard", kind: "select" }, { key: "ogDesc", kind: "textarea" }, { key: "ogImage", kind: "file" }], button: "save" },
  sitemap: { fields: [{ key: "autoSitemap", kind: "toggle" }, { key: "sitemapUrl", kind: "text", ltr: true, placeholder: "/sitemap.xml" }], button: "submitSitemap" },
  analytics: { fields: [{ key: "measurementId", kind: "text", ltr: true, placeholder: "G-XXXXXXXXXX" }, { key: "consentBanner", kind: "toggle" }], button: "connect" },
  visibility: { fields: [{ key: "allowIndexing", kind: "toggle" }, { key: "robots", kind: "textarea", ltr: true, placeholder: "User-agent: *\nAllow: /" }], button: "save" },
};
