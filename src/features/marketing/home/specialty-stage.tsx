"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Sculpture } from "./sculpture";
import type { Shape } from "./sculpture-shapes";

/** Backend template key (src/modules/website/templates.ts) → its shape. */
const shapeOf: Record<string, Shape> = { dental: "dental", dermatology: "derma", ophthalmology: "eye" };
/** Shown first: its blue template belongs to this page's colours, and the hero already opens with the tooth. */
export const firstTemplate = "ophthalmology";
const Picked = createContext<{ shape: Shape; pick: (template: string) => void }>({ shape: "eye", pick: () => {} });

/** Links the template picker to the sculpture above it. */
export function SpecialtyStage({ children }: { children: ReactNode }) {
  const [shape, setShape] = useState<Shape>("eye");
  return <Picked.Provider value={{ shape, pick: (key) => setShape(shapeOf[key] ?? "eye") }}>{children}</Picked.Provider>;
}

export const usePickShape = () => useContext(Picked).pick;

export function SpecialtySculpture({ className }: { className?: string }) {
  return <Sculpture shape={useContext(Picked).shape} className={className} />;
}
