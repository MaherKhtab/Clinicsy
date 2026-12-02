"use client";

import { animate, MotionConfig, motion, useReducedMotion } from "motion/react";
import Link, { useLinkStatus } from "next/link";
import { useEffect, useId, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** أدوات بأسلوب Fernly، بألوان Clinicsy وباتجاه الصفحة. المدخل CSS حتى يظهر المحتوى بلا JavaScript. */
const EASE = [0.22, 1, 0.36, 1] as const;

export function Motion({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function Card({ as: Tag = "section", i = 0, className, ...rest }: ComponentProps<"section"> & { as?: "section" | "div" | "li"; i?: number }) {
  return <Tag {...(rest as object)} style={{ "--i": i } as CSSProperties} className={cn("fy-enter relative min-w-0 rounded-[20px] bg-paper p-5 shadow-[0_8px_24px_-16px_rgb(14_28_47/.25)] sm:p-6", className)} />;
}

/** كلمة كلمة وليس حرفاً حرفاً، لأن فصل الحروف يكسر اتصال العربية. */
export function RiseTitle({ text, className }: { text: string; className?: string }) {
  return (
    <h1 className={cn("text-3xl leading-tight font-semibold text-balance xl:text-4xl", className)}>
      {text.split(" ").map((word, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="inline-block overflow-hidden py-1.5 align-top">
            <span className="fy-rise inline-block" style={{ "--i": i } as CSSProperties}>{word}</span>
          </span>
        </span>
      ))}
    </h1>
  );
}

/** يتحرك من القيمة السابقة إلى الجديدة عند تغيرها فقط. */
export function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const last = useRef(value);
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (last.current === value) return;
    if (reduce) {
      last.current = value;
      setShown(value);
      return;
    }
    const run = animate(last.current, value, { duration: 0.8, ease: EASE, onUpdate: (v) => setShown((last.current = v)) });
    return () => run.stop();
  }, [value, reduce]);
  return <>{Math.round(shown)}</>;
}

function Digit({ d }: { d: number }) {
  return (
    <span className="inline-block h-[1.2em] overflow-hidden leading-[1.2]">
      <motion.span className="grid" initial={false} animate={{ y: `${-d * 10}%` }} transition={{ duration: 0.45, ease: EASE }}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <span key={n} className="h-[1.2em]">{n}</span>)}
      </motion.span>
    </span>
  );
}

export function RollingTime({ seconds }: { seconds: number }) {
  const parts = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60];
  return (
    <span aria-hidden dir="ltr" className="flex tabular-nums">
      {parts.map((v, i) => (
        <span key={i} className="flex">
          {i > 0 && <span className="px-[.04em] leading-[1.2]">:</span>}
          {[...String(v).padStart(2, "0")].map((c, j) => <Digit key={j} d={Number(c)} />)}
        </span>
      ))}
    </span>
  );
}

function Pending() {
  const { pending } = useLinkStatus();
  return pending ? <span aria-hidden className="absolute inset-x-4 bottom-1 h-0.5 animate-pulse rounded-full bg-current" /> : null;
}

/** اختيار واحد من عدة روابط، والحبّة تنزلق إلى المختار. */
export function Segmented({ label, options, className }: { label: string; options: { href: string; text: string; on: boolean }[]; className?: string }) {
  const id = useId();
  return (
    <nav aria-label={label} className={cn("flex rounded-full bg-paper p-1 ring-1 ring-line/60", className)}>
      {options.map((o) => (
        <Link
          key={o.text}
          href={o.href}
          scroll={false}
          aria-current={o.on ? "true" : undefined}
          className={cn("relative flex h-11 flex-1 items-center justify-center rounded-full px-4 whitespace-nowrap transition-colors", o.on ? "font-medium text-on-primary" : "text-muted hover:text-ink active:bg-sky")}
        >
          {o.on && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", bounce: 0, duration: 0.45 }} />}
          <span className="relative">{o.text}</span>
          <Pending />
        </Link>
      ))}
    </nav>
  );
}

/** مقياس نصف دائري. الأجزاء بالترتيب من بداية السطر. */
export function Gauge({ parts, children }: { parts: { value: number; color: string }[]; children: ReactNode }) {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const path = "M32 120a98 98 0 0 1 196 0";
  let at = 0;
  const arcs = parts.map((p) => ({ ...p, end: (at += (p.value / total) * 100) }));
  return (
    <div className="relative mx-auto w-full max-w-72">
      <svg viewBox="0 0 260 142" aria-hidden className="h-auto w-full overflow-visible rtl:-scale-x-100">
        {arcs.reverse().map((a, i) => a.value > 0 && (
          <path key={i} d={path} pathLength={100} fill="none" stroke={a.color} strokeWidth={40} strokeLinecap="round" strokeDasharray={`${a.end} 200`} className="transition-[stroke-dasharray] duration-700 ease-calm" />
        ))}
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">{children}</div>
    </div>
  );
}
