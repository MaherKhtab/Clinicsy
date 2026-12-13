import type { ReactNode } from "react";
import { button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Same content edges on every section. */
export const wrap = "mx-auto w-full max-w-6xl px-5";

/** Buttons shift tone on hover and press in a little on click. On the public site they glow (src/styles/glow-button.css). */
export const cta = (look: "primary" | "quiet" = "primary", extra?: string) =>
  button(look, cn(look === "primary" ? "glow-button" : "glow-button-quiet", "whitespace-nowrap transition-[scale,opacity,background-color] duration-150 active:scale-[.98] motion-reduce:transition-none", extra));

/** One home section. `band` changes the paper edge to edge; the others are parted by space alone (home.css). */
export function Section({ id, band, className, children }: { id: string; band?: "tint"; className?: string; children: ReactNode }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(band ? "home-band" : "home-gap", band === "tint" && "bg-(--tint)", className)}
    >
      <div className={wrap}>{children}</div>
    </section>
  );
}

/** Heading on one side, its line on the other, sharing a baseline. */
export function Heading({ id, title, lead }: { id: string; title: string; lead?: string }) {
  return (
    <div className="grid gap-x-12 gap-y-4 lg:grid-cols-[7fr_5fr] lg:items-end">
      <h2 id={`${id}-title`} className="home-section max-w-[22ch]">{title}</h2>
      {lead && <p className="max-w-[52ch] text-lg leading-relaxed text-muted">{lead}</p>}
    </div>
  );
}

/** A clinic's web address inside a sentence: kept on one line and left to right, also in Arabic text. */
export const withAddress = (text: string) =>
  text.split(/([a-z0-9-]+\.clinicsy\.com)/).map((part, i) => (i % 2 ? <bdi key={i} dir="ltr" className="whitespace-nowrap">{part}</bdi> : part));

/**
 * The page follows one appointment, 10:30: in the dashboard, the booking slots, the doctor's day and the reminder.
 * In the drawings only this time is blue; their buttons and switches stay neutral, so they never look clickable.
 */
export const theSlot = "bg-primary text-on-primary";
export const drawnButton = "grid h-11 place-items-center rounded-lg border border-field text-sm font-medium";

/** Small pieces of the product's own interface, drawn in HTML. */
export const panel = "rounded-xl border border-line bg-paper text-ink";
