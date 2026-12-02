import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function Breadcrumbs({ label, parent, current }: { label: string; parent: { href: string; text: string }; current: string }) {
  return (
    <nav aria-label={label}>
      <ol className="flex flex-wrap items-center gap-x-1.5 text-muted">
        <li><Link href={parent.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">{parent.text}</Link></li>
        <li aria-hidden><ChevronLeft className="size-4 ltr:-scale-x-100" /></li>
        <li aria-current="page" className="text-ink"><bdi>{current}</bdi></li>
      </ol>
    </nav>
  );
}
