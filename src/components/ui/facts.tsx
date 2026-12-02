import type { ReactNode } from "react";

export function Facts({ items, empty }: { items: [label: string, value: ReactNode][]; empty?: string }) {
  return (
    <dl className="grid gap-x-8 gap-y-4 @2xl:grid-cols-2">
      {items.map(([label, value]) => <div key={label} className="min-w-0"><dt className="text-sm text-muted">{label}</dt><dd className="break-words">{value || empty}</dd></div>)}
    </dl>
  );
}
