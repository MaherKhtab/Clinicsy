"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { TextField } from "./wizard-form";

const PRESETS = [15, 20, 30, 45, 60];

/** Duration in minutes: a number field with the common lengths one tap away. */
export function DurationField({ label, preset }: { label: string; preset: string }) {
  const [value, setValue] = useState("30");
  return (
    <div className="grid gap-3">
      <TextField name="durationMinutes" label={label} type="number" inputMode="numeric" min={5} max={480} step={5} ltr value={value} onChange={(e) => setValue(e.target.value)} />
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={value === String(n)}
            onClick={() => setValue(String(n))}
            className={cn(
              "min-h-11 cursor-pointer rounded-full border px-4 text-sm font-medium transition-[background-color,border-color,translate] hover:-translate-y-px active:translate-y-0",
              value === String(n) ? "border-ink bg-ink text-ground" : "border-line hover:border-field",
            )}
          >
            {preset.replace("{n}", String(n))}
          </button>
        ))}
      </div>
    </div>
  );
}
