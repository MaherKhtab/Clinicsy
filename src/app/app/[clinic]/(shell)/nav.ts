import {
  BellRing, CalendarCheck2, ChartNoAxesColumn, ClipboardList, Clock, Globe, House, LayoutDashboard,
  MapPin, Settings, Stethoscope, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/modules/rbac/permissions";

export type SidebarId =
  | "home" | "dashboard" | "appointments" | "patients" | "team" | "branches" | "website"
  | "services" | "analytics" | "finance" | "hours" | "notifications" | "settings";

type Entry = {
  id: SidebarId;
  /** Relative to /app/{slug}. */
  path: string;
  icon: LucideIcon;
  /** Other pages that belong to this section (highlighted with it). */
  also?: readonly string[];
  /** Any one of these permissions shows the item; none listed = everyone. */
  anyOf?: readonly Permission[];
};

/** The clinic dashboard sidebar, in the owner's order (spec 2026-12-12-clinic-sidebar-design.md). */
export const SIDEBAR: readonly Entry[] = [
  { id: "home", path: "", icon: House },
  { id: "dashboard", path: "/dashboard", icon: LayoutDashboard },
  { id: "appointments", path: "/appointments", icon: CalendarCheck2, anyOf: ["appointments.read"] },
  { id: "patients", path: "/patients", icon: Users, anyOf: ["patients.read"] },
  { id: "team", path: "/doctors", icon: Stethoscope, also: ["/staff"], anyOf: ["doctors.manage", "staff.invite"] },
  { id: "branches", path: "/branches", icon: MapPin, anyOf: ["branches.manage"] },
  { id: "website", path: "/website", icon: Globe, also: ["/domains"], anyOf: ["website.edit"] },
  { id: "services", path: "/services", icon: ClipboardList, anyOf: ["services.manage"] },
  { id: "analytics", path: "/analytics", icon: ChartNoAxesColumn, anyOf: ["settings.manage"] },
  { id: "finance", path: "/billing", icon: Wallet, anyOf: ["billing.manage"] },
  { id: "hours", path: "/hours", icon: Clock, anyOf: ["branches.manage"] },
  { id: "notifications", path: "/notifications", icon: BellRing },
  { id: "settings", path: "/settings", icon: Settings, also: ["/audit"], anyOf: ["settings.manage"] },
];

export type SidebarItem = { id: SidebarId; path: string };

/** The items a member may see. Only hides links: every page still checks permissions itself. */
export function visibleItems(perms: ReadonlySet<Permission>): SidebarItem[] {
  return SIDEBAR.filter((e) => !e.anyOf || e.anyOf.some((p) => perms.has(p))).map((e) => ({
    id: e.id,
    // Inviting staff without managing doctors: the doctors page would refuse, so open the staff page.
    path: e.id === "team" && !perms.has("doctors.manage") ? "/staff" : e.path,
  }));
}

/** Pages grouped under one section; labelled with the existing nav.<key> texts. */
const SUBS: Partial<Record<SidebarId, readonly { key: "doctors" | "staff" | "website" | "domains" | "settings" | "audit"; path: string; perm: Permission }[]>> = {
  team: [{ key: "doctors", path: "/doctors", perm: "doctors.manage" }, { key: "staff", path: "/staff", perm: "staff.invite" }],
  website: [{ key: "website", path: "/website", perm: "website.edit" }, { key: "domains", path: "/domains", perm: "website.publish" }],
  settings: [{ key: "settings", path: "/settings", perm: "settings.manage" }, { key: "audit", path: "/audit", perm: "audit.read" }],
};

export type SubLink = { key: "doctors" | "staff" | "website" | "domains" | "settings" | "audit"; path: string };

/**
 * The pages a section groups, when the member may open more than one of them (otherwise the section link
 * itself is enough). Keeps staff invitations, domains and the audit log reachable from the sidebar.
 */
export function subLinks(id: SidebarId, perms: ReadonlySet<Permission>): SubLink[] {
  const open = (SUBS[id] ?? []).filter((s) => perms.has(s.perm)).map(({ key, path }) => ({ key, path }));
  return open.length > 1 ? open : [];
}

export function isActive(item: SidebarItem, pathname: string, base: string): boolean {
  if (item.id === "home") return pathname === base;
  const entry = SIDEBAR.find((e) => e.id === item.id);
  const paths = new Set([item.path, entry?.path ?? item.path, ...(entry?.also ?? [])]);
  return [...paths].some((p) => pathname === base + p || pathname.startsWith(`${base}${p}/`));
}
