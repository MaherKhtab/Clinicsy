import { CalendarCheck2, CircleHelp, ClipboardList, Clock, Info, Phone, Quote, Sparkles, Stethoscope, type LucideIcon } from "lucide-react";
import type { Permission } from "@/modules/rbac/permissions";
import type { SectionType } from "@/modules/website/sections";

/**
 * What the editor shows beside each section: an icon and, for sections filled from clinic data,
 * a note on where that data comes from (`managed`) and, when that page works, a link to it (`managedAt` + permission).
 * Copy lives in the dictionaries: `web.guide.<type>` and `web.guide.<type>.managed`.
 */
export const SECTION_GUIDE: Record<SectionType, { icon: LucideIcon; managed?: true; managedAt?: "/services" | "/doctors" | "/settings"; perm?: Permission }> = {
  hero: { icon: Sparkles },
  about: { icon: Info },
  services: { icon: ClipboardList, managed: true, managedAt: "/services", perm: "services.manage" },
  doctors: { icon: Stethoscope, managed: true, managedAt: "/doctors", perm: "doctors.manage" },
  // no link yet: the /hours page is still "coming soon" (hours are set during onboarding)
  hours: { icon: Clock, managed: true },
  booking: { icon: CalendarCheck2 },
  faq: { icon: CircleHelp },
  testimonials: { icon: Quote },
  contact: { icon: Phone, managed: true, managedAt: "/settings", perm: "settings.manage" },
};

export const PLACEHOLDER_FIELDS = ["title", "subtitle", "body", "intro", "ctaLabel", "imageUrl", "mapUrl", "question", "answer", "quote", "author"] as const;
