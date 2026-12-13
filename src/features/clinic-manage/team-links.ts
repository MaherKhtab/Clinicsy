import { Mail, ShieldCheck, Stethoscope, Users } from "lucide-react";
import type { ClinicContext } from "@/modules/rbac/permissions";
import { can } from "@/modules/rbac/policy";
import type { HeaderLink } from "./ui";

type T = (key: "team.nav.doctors" | "team.nav.employees" | "team.nav.roles" | "team.nav.invitations") => string;

/** The team section's pages the member may open, without the current one. */
export function teamLinks(ctx: ClinicContext, base: string, t: T, current: "doctors" | "employees" | "roles" | "invitations"): HeaderLink[] {
  const all: [typeof current, string, HeaderLink["icon"], boolean][] = [
    ["doctors", "/doctors", Stethoscope, can(ctx, "doctors.manage")],
    ["employees", "/staff", Users, can(ctx, "staff.invite")],
    ["roles", "/staff/roles", ShieldCheck, can(ctx, "staff.invite")],
    ["invitations", "/staff/invitations", Mail, can(ctx, "staff.invite")],
  ];
  return all.filter(([k, , , ok]) => ok && k !== current).map(([k, path, icon]) => ({ href: `${base}${path}`, text: t(`team.nav.${k}`), icon }));
}
