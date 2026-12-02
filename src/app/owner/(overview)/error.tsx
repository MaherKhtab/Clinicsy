"use client";

import { LoadError } from "@/components/ui/load-error";

export default function OverviewError({ reset }: { error: Error; reset: () => void }) {
  return <LoadError area="overview" reset={reset} />;
}
