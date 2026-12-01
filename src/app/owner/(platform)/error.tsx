"use client";

import { LoadError } from "@/components/ui/load-error";

export default function PlatformError({ reset }: { error: Error; reset: () => void }) {
  return <LoadError area="platform" reset={reset} />;
}
