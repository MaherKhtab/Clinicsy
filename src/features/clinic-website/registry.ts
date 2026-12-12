import type { Permission } from "@/modules/rbac/permissions";

/** The website hub: four groups of sections. `ready` = runs on a real backend; the rest show disabled ("قيد التجهيز"). */
export const SITE_GROUPS = ["manage", "design", "content", "domain"] as const;
export type SiteGroup = (typeof SITE_GROUPS)[number];

export type SiteSectionId =
  | "pages" | "navigation" | "media" | "blog"
  | "themes" | "editor" | "colors" | "header" | "custom"
  | "info" | "services" | "doctors" | "departments" | "facilities" | "testimonials" | "faqs"
  | "domains" | "seo" | "meta" | "sitemap" | "analytics" | "visibility";

export type SiteSection = { id: SiteSectionId; group: SiteGroup; ready: boolean; perm: Permission };

const s = (id: SiteSectionId, group: SiteGroup, ready: boolean, perm: Permission = "website.edit"): SiteSection => ({ id, group, ready, perm });

export const SITE_SECTIONS: readonly SiteSection[] = [
  s("pages", "manage", false), s("navigation", "manage", false), s("media", "manage", false), s("blog", "manage", false),
  s("themes", "design", true), s("editor", "design", true), s("colors", "design", true), s("header", "design", false), s("custom", "design", true),
  s("info", "content", true), s("services", "content", true), s("doctors", "content", true), s("departments", "content", false),
  s("facilities", "content", false), s("testimonials", "content", true), s("faqs", "content", true),
  s("domains", "domain", true, "website.publish"), s("seo", "domain", false), s("meta", "domain", false),
  s("sitemap", "domain", false), s("analytics", "domain", false), s("visibility", "domain", false),
];

export const findSiteSection = (id: string): SiteSection | undefined => SITE_SECTIONS.find((x) => x.id === id);

/** Groups with the sections this member may open. */
export function siteGroups(can: (p: Permission) => boolean): { id: SiteGroup; sections: SiteSection[] }[] {
  return SITE_GROUPS.map((id) => ({ id, sections: SITE_SECTIONS.filter((x) => x.group === id && can(x.perm)) }));
}

export const isSiteGroup = (v: string): v is SiteGroup => (SITE_GROUPS as readonly string[]).includes(v);
