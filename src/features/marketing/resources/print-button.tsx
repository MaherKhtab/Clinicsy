"use client";

import { Printer } from "lucide-react";
import { cta } from "../home/ui";

/** Opens the browser's print dialog, where "Save as PDF" turns the checklist into a file. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={cta("primary", "gap-2 px-6")}>
      <Printer className="size-4" aria-hidden="true" />{label}
    </button>
  );
}
