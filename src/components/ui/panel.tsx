import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** سطح قسم في الصفحة. العنوان يسمّي القسم لقارئ الشاشة. */
export function Panel({ id, title, aside, className, children }: { id: string; title: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className={cn("min-w-0 rounded-2xl bg-paper p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={`${id}-title`} className="text-lg font-semibold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="max-w-[60ch] rounded-xl bg-ground px-4 py-6 text-muted">{children}</p>;
}
