"use client";

import { Pause, Play } from "lucide-react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Sculpture } from "./sculpture";
import { shapes, type Shape } from "./sculpture-shapes";

/** The hero's sculpture with its three specialties. It moves on to the next one as it is scrolled up the screen; the buttons pick one. */
export function HeroStage({ labels, group, pause, play }: { labels: Record<Shape, string>; group: string; pause: string; play: string }) {
  const [shape, setShape] = useState<Shape>("dental");
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced || paused) return;
    /** 0 while the sculpture stands in the middle of the screen, 2 when it is about to leave at the top. */
    const stepAt = () => {
      const box = stage.current?.getBoundingClientRect();
      const middle = box ? (box.top + box.height / 2) / window.innerHeight : 1;
      return middle < 0.14 ? 2 : middle < 0.3 ? 1 : 0;
    };
    let step = stepAt();
    const onScroll = () => {
      const next = stepAt();
      if (next === step) return;
      step = next;
      setShape(shapes[next]);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [reduced, paused]);

  const control = "min-h-11 cursor-pointer rounded-xl text-sm whitespace-nowrap transition-[color,background-color,scale] duration-150 active:scale-[.98] motion-reduce:transition-none";
  return (
    <div ref={stage} data-motion={paused ? "paused" : "running"} className="relative">
      <Sculpture shape={shape} paused={paused} className="mx-auto max-w-[min(100%,46svh)] lg:max-w-[min(100%,60svh)]" />
      <div role="group" aria-label={group} className="flex flex-wrap justify-center gap-2">
        {shapes.map((s) => (
          <button key={s} type="button" aria-pressed={s === shape} onClick={() => setShape(s)} className={cn(control, "px-1.5 font-medium sm:px-3", s === shape ? "bg-sky text-ink" : "text-muted hover:text-ink")}>{labels[s]}</button>
        ))}
      </div>
      <button type="button" aria-label={paused ? play : pause} onClick={() => setPaused((p) => !p)} className={cn(control, "absolute end-0 top-0 grid w-11 place-items-center text-muted hover:text-ink motion-reduce:hidden")}>
        {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

/** The product lies back in depth and stands up as it is scrolled into view; then it is an ordinary, usable panel. */
export function Rise({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.35"] });
  const transform = useTransform(scrollYProgress, (p) => (p >= 1 ? "none" : `perspective(1400px) rotateX(calc(var(--rise) * ${1 - p})) scale(${0.9 + p * 0.1})`));
  return (
    <div ref={ref}>
      <motion.div style={{ transform, transformOrigin: "50% 0%" }} className="[--rise:12deg] motion-reduce:transform-none! lg:[--rise:34deg]">{children}</motion.div>
    </div>
  );
}
