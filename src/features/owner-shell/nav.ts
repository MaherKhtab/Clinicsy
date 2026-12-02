import { Building2, CreditCard, LayoutDashboard, LayoutTemplate, LifeBuoy, Settings, ShieldCheck, Users } from "lucide-react";

/** الترتيب مطابق لصفحة 7 من الـ Blueprint. also: مسارات الـ Blueprint التي تنتمي للقسم نفسه. */
export const navItems = [
  { id: "overview", href: "/owner", icon: LayoutDashboard, also: [] },
  { id: "clinics", href: "/owner/clinics", icon: Building2, also: [] },
  { id: "billing", href: "/owner/plans", icon: CreditCard, also: ["/owner/billing", "/owner/subscriptions", "/owner/invoices", "/owner/payments"] },
  { id: "users", href: "/owner/users", icon: Users, also: [] },
  { id: "templates", href: "/owner/templates", icon: LayoutTemplate, also: ["/owner/features", "/owner/feature-flags"] },
  { id: "support", href: "/owner/support", icon: LifeBuoy, also: [] },
  { id: "security", href: "/owner/security", icon: ShieldCheck, also: [] },
  { id: "settings", href: "/owner/settings", icon: Settings, also: [] },
] as const;

export type NavId = (typeof navItems)[number]["id"];

/** صفحة فرعية مثل /owner/clinics/12 تُبقي قسمها مفعّلاً. */
export function activeIndex(pathname: string) {
  return navItems.findIndex(({ href, also }) =>
    href === "/owner" ? pathname === href : [href, ...also].some((path) => pathname === path || pathname.startsWith(`${path}/`)),
  );
}
