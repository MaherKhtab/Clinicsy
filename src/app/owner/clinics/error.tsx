"use client";

import { LoadError } from "@/components/ui/load-error";

export default function ClinicsError({ reset }: { error: Error; reset: () => void }) {
  return <LoadError area="clinics" reset={reset} />;
}
