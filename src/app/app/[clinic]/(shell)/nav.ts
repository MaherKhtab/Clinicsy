import {
  BellRing, CalendarCheck2, ChartNoAxesColumn, ClipboardList, Clock, Globe, House, LayoutDashboard,
  MapPin, Settings, Stethoscope, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/modules/rbac/permissions";
import { SITE_GROUPS, SITE_SECTIONS } from "@/features/clinic-website/registry";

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
  { id: "finance", path: "/finance", icon: Wallet, also: ["/billing"], anyOf: ["billing.manage"] },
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

type Sub = {
  key: string; path: string; perm: Permission; label: string; also?: readonly string[];
  /** Query the link carries (the requests view of the appointment list). */
  query?: string;
  /** Lit only on the path itself, not on pages below it. */
  exact?: boolean;
  /** Lit only when the page's query has (`when`) or lacks (`unless`) this value. */
  when?: readonly [string, string];
  unless?: readonly [string, string];
  /** Also lit on paths (relative to the clinic) matching this pattern, e.g. a single appointment. */
  match?: string;
};

/** The workspace's five appointment pages; "details" opens the next appointment, "requests" the pending ones. */
const APPOINTMENT_SUBS: Sub[] = [
  { key: "list", path: "/appointments", perm: "appointments.read", label: "appt.sub.list", exact: true, unless: ["status", "pending"] },
  { key: "calendar", path: "/appointments/calendar", perm: "appointments.read", label: "appt.sub.calendar" },
  { key: "new", path: "/appointments/new", perm: "appointments.create", label: "appt.sub.new" },
  { key: "details", path: "/appointments/details", perm: "appointments.read", label: "appt.sub.details", match: "^/appointments/(?!calendar(?:/|$)|new(?:/|$))[^/]+$" },
  { key: "requests", path: "/appointments", perm: "appointments.read", label: "appt.sub.requests", query: "status=pending&period=all", exact: true, when: ["status", "pending"] },
];

/** The four patient pages; a single patient file lights "files" (the visits page also needs appointments.read). */
const PATIENT_SUBS: Sub[] = [
  { key: "list", path: "/patients", perm: "patients.read", label: "pt.sub.list", exact: true },
  { key: "new", path: "/patients/new", perm: "patients.manage", label: "pt.sub.new" },
  { key: "files", path: "/patients/files", perm: "patients.read", label: "pt.sub.files", match: "^/patients/(?!new(?:/|$)|files(?:/|$)|visits(?:/|$))[^/]+$" },
  { key: "visits", path: "/patients/visits", perm: "patients.read", label: "pt.sub.visits" },
];

/** The website hub's four groups, each with its own page; a group stays lit while one of its sections is open. */
const WEBSITE_SUBS: Sub[] = SITE_GROUPS.map((g) => ({
  key: g, path: `/website/group/${g}`, perm: "website.edit", label: `site.group.${g}`,
  also: [...SITE_SECTIONS.filter((x) => x.group === g).map((x) => `/website/${x.id}`), ...(g === "domain" ? ["/domains"] : [])],
}));

/** Pages grouped under one section, labelled with dictionary keys. */
const SUBS: Partial<Record<SidebarId, readonly Sub[]>> = {
  appointments: APPOINTMENT_SUBS,
  patients: PATIENT_SUBS,
  team: [
    { key: "doctors", path: "/doctors", perm: "doctors.manage", label: "mg.sub.doctors" },
    { key: "employees", path: "/staff", perm: "staff.invite", label: "mg.sub.employees", exact: true },
    { key: "roles", path: "/staff/roles", perm: "staff.invite", label: "mg.sub.roles" },
    { key: "invitations", path: "/staff/invitations", perm: "staff.invite", label: "mg.sub.invitations" },
  ],
  branches: [
    { key: "list", path: "/branches", perm: "branches.manage", label: "mg.sub.branchList", exact: true, match: "^/branches/(?!contact(?:/|$)|team(?:/|$))[^/]+$" },
    { key: "contact", path: "/branches/contact", perm: "branches.manage", label: "mg.sub.contact" },
    { key: "team", path: "/branches/team", perm: "branches.manage", label: "mg.sub.branchTeam" },
  ],
  services: [
    { key: "list", path: "/services", perm: "services.manage", label: "mg.sub.serviceList", exact: true, match: "^/services/(?!categories(?:/|$)|prices(?:/|$)|assignment(?:/|$))[^/]+$" },
    { key: "categories", path: "/services/categories", perm: "services.manage", label: "mg.sub.categories" },
    { key: "prices", path: "/services/prices", perm: "services.manage", label: "mg.sub.prices" },
    { key: "assignment", path: "/services/assignment", perm: "services.manage", label: "mg.sub.assignment" },
  ],
  finance: [
    { key: "revenue", path: "/finance", perm: "billing.manage", label: "mg.sub.revenue" },
    { key: "subscription", path: "/billing", perm: "billing.manage", label: "mg.sub.subscription" },
  ],
  website: WEBSITE_SUBS,
  settings: [{ key: "settings", path: "/settings", perm: "settings.manage", label: "nav.settings" }, { key: "audit", path: "/audit", perm: "audit.read", label: "nav.audit" }],
};

export type SubLink = Omit<Sub, "perm" | "also"> & { also: readonly string[] };

/**
 * The pages a section groups, when the member may open more than one of them (otherwise the section link
 * itself is enough). Keeps staff invitations, the website groups and the audit log reachable from the sidebar.
 */
export function subLinks(id: SidebarId, perms: ReadonlySet<Permission>): SubLink[] {
  const open = (SUBS[id] ?? []).filter((s) => perms.has(s.perm)).map(({ perm: _perm, also, ...rest }) => ({ ...rest, also: also ?? [] }));
  return open.length > 1 ? open : [];
}

/** A sub-link is lit on its own page and on the pages it groups (`search` is the page's query string). */
export function subActive(sub: Pick<Sub, "path" | "also" | "exact" | "when" | "unless" | "match">, pathname: string, base: string, search = ""): boolean {
  const q = new URLSearchParams(search);
  if (sub.when && q.get(sub.when[0]) !== sub.when[1]) return false;
  if (sub.unless && q.get(sub.unless[0]) === sub.unless[1]) return false;
  if (sub.match && pathname.startsWith(`${base}/`) && new RegExp(sub.match).test(pathname.slice(base.length))) return true;
  return [sub.path, ...(sub.also ?? [])].some((p) => pathname === base + p || (!sub.exact && pathname.startsWith(`${base}${p}/`)));
}

export function isActive(item: SidebarItem, pathname: string, base: string): boolean {
  if (item.id === "home") return pathname === base;
  const entry = SIDEBAR.find((e) => e.id === item.id);
  const paths = new Set([item.path, entry?.path ?? item.path, ...(entry?.also ?? [])]);
  return [...paths].some((p) => pathname === base + p || pathname.startsWith(`${base}${p}/`));
}

/** Pages that bring their own sidebar: there the main one folds to an icon rail on wide screens (as in Shopify's settings). */
export const railFor = (pathname: string, base: string) => pathname === `${base}/settings` || pathname.startsWith(`${base}/settings/`);
