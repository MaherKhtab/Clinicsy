"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Table of contents for /legal and /faq. Marks the section being read so a long text keeps its place. */
export function LegalToc({ label, items, extra }: { label: string; items: { id: string; label: string }[]; extra?: { href: string; label: string } }) {
  const [active, setActive] = useState(items[0]?.id);
  useEffect(() => {
    const seen = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const i of items) {
      const el = document.getElementById(i.id);
      if (el) seen.observe(el);
    }
    return () => seen.disconnect();
  }, [items]);

  const item = "block rounded-xl border px-3.5 py-2 transition-colors lg:rounded-s-none lg:border-y-transparent lg:border-e-transparent lg:border-s-2";
  return (
    <nav aria-label={label} className="lg:sticky lg:top-26">
      <p className="text-sm font-medium text-muted">{label}</p>
      <ul className="mt-3 flex flex-wrap gap-2 lg:grid lg:gap-1">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              aria-current={active === i.id ? "location" : undefined}
              className={cn(item, active === i.id ? "border-primary bg-sky/50 text-ink" : "border-line text-muted hover:bg-paper hover:text-ink")}
            >
              {i.label}
            </a>
          </li>
        ))}
        {extra && <li>
          <Link href={extra.href} className={cn(item, "border-line text-muted hover:bg-paper hover:text-ink")}>{extra.label}</Link>
        </li>}
      </ul>
    </nav>
  );
}
