"use client";

import { motion, useReducedMotion } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The feature row holding the marker; null while nothing moves, when every row shows its own. */
const Active = createContext<string | null>(null);

/** Follows which feature row is being read, so the 10:30 appointment can move there. */
export function SlotJourney({ children, className }: { children: ReactNode; className?: string }) {
  const list = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState("booking");
  const [moves, setMoves] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    setMoves(!reduced);
    if (reduced) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive((e.target as HTMLElement).dataset.slotRow ?? "booking")),
      { rootMargin: "-40% 0px -40% 0px" },
    );
    list.current?.querySelectorAll("[data-slot-row]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reduced]);
  return <Active.Provider value={moves ? active : null}><ul ref={list} className={className}>{children}</ul></Active.Provider>;
}

/** The 10:30 appointment in one row. One blue marker travels between the rows; without motion each row shows its own. */
export function Slot({ row, className }: { row: string; className?: string }) {
  const active = useContext(Active);
  const on = active === null || active === row;
  return (
    <span dir="ltr" className={cn("relative grid place-items-center rounded-lg tabular-nums", className)}>
      <span className="absolute inset-0 rounded-lg border border-field bg-paper" />
      {on && (
        <motion.span
          layoutId={active === null ? undefined : "slot-1030"}
          transition={{ type: "spring", duration: 0.7, bounce: 0.12 }}
          style={{ borderRadius: 8 }}
          className="absolute inset-0 z-10 bg-primary"
        />
      )}
      <span className={cn("relative z-20 transition-colors duration-300", on ? "text-on-primary" : "text-ink")}>10:30</span>
    </span>
  );
}
