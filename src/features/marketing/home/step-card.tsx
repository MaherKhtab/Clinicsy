/*
 * From Uiverse.io by 00Kubi - https://uiverse.io/00Kubi/cowardly-eagle-56
 * MIT License, Copyright (c) kennyotsu (kotsu), 00Kubi (Kubi)
 */
"use client";

import { useRef, type PointerEvent, type ReactNode } from "react";
import "./step-card.css";

const parts = (n: number) => Array.from({ length: n }, (_, i) => <span key={i} />);

/**
 * One step as a dark card that tilts towards the pointer, with growing lines, a scan line, corners, glow and particles.
 * At rest it shows `face`; under the pointer that gives way to `children`, the screen the step happens on.
 * Touch screens have no hover, so they show the screen straight away. `name` is always readable at the foot.
 *
 * The original tilts through 25 invisible hover zones; the same angles are read here from the pointer's position.
 */
export function StepCard({ face, name, children }: { face: ReactNode; name: ReactNode; children: ReactNode }) {
  const card = useRef<HTMLDivElement>(null);

  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || !card.current) return;
    // The frame does not turn, so the angle never feeds back into the measurement.
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    card.current.style.transform = `rotateX(${20 - y * 40}deg) rotateY(${x * 20 - 10}deg)`;
  };
  const rest = () => card.current?.style.removeProperty("transform");

  return (
    <div className="step-card" onPointerMove={tilt} onPointerLeave={rest}>
      <div ref={card} className="step-card-body">
        <div aria-hidden="true" className="step-card-glare" />
        <div aria-hidden="true" className="step-card-lines">{parts(4)}</div>
        <div aria-hidden="true" className="step-card-glow">{parts(3)}</div>
        <div aria-hidden="true" className="step-card-face">{face}</div>
        <div aria-hidden="true" className="step-card-screen">{children}</div>
        <div className="step-card-name">{name}</div>
        <div aria-hidden="true" className="step-card-particles">{parts(6)}</div>
        <div aria-hidden="true" className="step-card-corners">{parts(4)}</div>
        <div aria-hidden="true" className="step-card-scan" />
      </div>
    </div>
  );
}
