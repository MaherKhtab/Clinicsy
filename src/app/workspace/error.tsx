"use client";

import { LoadError } from "@/components/ui/load-error";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return <main className="grid min-h-dvh place-items-center p-5"><LoadError area="app" reset={reset} /></main>;
}
