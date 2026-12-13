import { Banknote, Building2, Contact, LayoutList, Link2, Tags, Users } from "lucide-react";
import type { HeaderLink } from "./ui";

type T = (key: string) => string;

/** The branches section's pages, without the current one. */
export function branchLinks(base: string, t: T, current: "list" | "contact" | "team"): HeaderLink[] {
  const all = [["list", "/branches", Building2], ["contact", "/branches/contact", Contact], ["team", "/branches/team", Users]] as const;
  return all.filter(([k]) => k !== current).map(([k, path, icon]) => ({ href: `${base}${path}`, text: t(`br.nav.${k}`), icon }));
}

/** The services section's pages, without the current one. */
export function serviceLinks(base: string, t: T, current: "list" | "categories" | "prices" | "assignment"): HeaderLink[] {
  const all = [["list", "/services", LayoutList], ["prices", "/services/prices", Banknote], ["assignment", "/services/assignment", Link2], ["categories", "/services/categories", Tags]] as const;
  return all.filter(([k]) => k !== current).map(([k, path, icon]) => ({ href: `${base}${path}`, text: t(`sv.nav.${k}`), icon }));
}
