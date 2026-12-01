import { BellRing, CalendarCheck2, ChartNoAxesColumn, ClipboardList, Clock, CreditCard, Globe, LayoutDashboard, MapPin, Stethoscope, Users } from "lucide-react";
import type { Role } from "./contract";

/** الترتيب مطابق للأقسام 3.1 إلى 3.11 في الـ Blueprint. subs: الأقسام الفرعية لكل صفحة. */
export const groups = [
  {
    id: "day",
    items: [
      { id: "dashboard", icon: LayoutDashboard, subs: ["today", "upcoming", "calendar", "activity", "alerts", "stats"] },
      { id: "appointments", icon: CalendarCheck2, subs: ["list", "calendar", "new", "details", "requests"] },
      { id: "patients", icon: Users, subs: ["list", "new", "files", "visits"] },
    ],
  },
  {
    id: "clinic",
    items: [
      { id: "staff", icon: Stethoscope, subs: ["doctors", "employees", "roles", "invitations"] },
      { id: "services", icon: ClipboardList, subs: ["list", "categories", "prices", "assignment"] },
      { id: "hours", icon: Clock, subs: ["clinic", "doctors", "breaks", "holidays"] },
    ],
  },
  {
    id: "reach",
    items: [
      { id: "notifications", icon: BellRing, subs: ["inbox", "reminders", "templates", "log"] },
      { id: "website", icon: Globe, subs: ["content", "design", "languages", "domain", "seo", "preview"] },
    ],
  },
  {
    id: "manage",
    items: [
      { id: "branches", icon: MapPin, subs: ["list", "contact", "team"] },
      { id: "analytics", icon: ChartNoAxesColumn, subs: ["overview", "appointments", "doctors", "services", "sources"] },
      { id: "settings", icon: CreditCard, subs: ["general", "plan", "invoices", "payment", "security"] },
    ],
  },
] as const;

export const navItems = groups.flatMap((g) => [...g.items]);
export type SectionId = (typeof navItems)[number]["id"];
type Item = (typeof navItems)[number];

export const hrefOf = (id: SectionId) => `/workspace/${id}`;
/** أقسام الصفحة الرئيسية أجزاء منها، والباقي صفحات. */
export const subHref = (id: SectionId, sub: string) => 
  id === "dashboard" ? `${hrefOf(id)}#${sub}` : id === "appointments" && sub === "list" ? hrefOf(id) : id === "appointments" && sub === "requests" ? `${hrefOf(id)}?status=pending&period=all` : `${hrefOf(id)}/${sub}`;
export const sectionOf = (pathname: string) => navItems.find(({ id }) => pathname === hrefOf(id) || pathname.startsWith(`${hrefOf(id)}/`))?.id;
/** التنبيهات والإحصائيات غير موجودة في صفحة من لا صلاحية له. */
export const subsFor = (item: Item, role: Role): readonly string[] =>
  item.id === "dashboard" && role !== "owner" && role !== "admin" ? item.subs.filter((s) => s !== "alerts" && s !== "stats") : item.subs;
