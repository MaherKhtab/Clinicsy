"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

/** Sidebar link of the clinic dashboard; marks the section that is open. */
export function NavLink({ href, exact, children }: { href: string; exact?: boolean; children: React.ReactNode }) {
  const path = usePathname();
  const active = exact ? path === href : path === href || path.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "block rounded-xl px-3 py-2.5 transition-colors",
        active ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}
