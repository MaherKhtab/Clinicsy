import { CalendarClock, FolderOpen, List, UserPlus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { button } from "@/components/ui/button";

type Page = "list" | "files" | "visits" | "new";

/** Title, one line under it, and the section's other pages as buttons (the current one left out). */
export function PtHeader({ title, lead, base, current, canAdd, labels, children }: {
  title: string; lead: string; base: string; current: Page; canAdd: boolean;
  labels: Record<Page, string>; children?: ReactNode;
}) {
  const links: [Page, string, typeof List][] = [["list", "/patients", List], ["files", "/patients/files", FolderOpen], ["visits", "/patients/visits", CalendarClock]];
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        {children}
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="mt-1 max-w-[60ch] text-muted">{lead}</p>
      </div>
      <nav aria-label={labels.list} className="flex w-full flex-wrap gap-2 sm:w-auto">
        {links.filter(([p]) => p !== current && labels[p]).map(([p, path, Icon]) => (
          <Link key={p} href={`${base}${path}`} className={button("quiet", "grow rounded-full")}><Icon aria-hidden className="size-5" strokeWidth={1.75} />{labels[p]}</Link>
        ))}
        {canAdd && current !== "new" && <Link href={`${base}/patients/new`} className={button("primary", "grow rounded-full")}><UserPlus aria-hidden className="size-5" strokeWidth={1.75} />{labels.new}</Link>}
      </nav>
    </header>
  );
}
