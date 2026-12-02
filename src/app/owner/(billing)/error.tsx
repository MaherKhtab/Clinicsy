"use client";

import { LoadError } from "@/components/ui/load-error";

export default function BillingError({ reset }: { error: Error; reset: () => void }) {
  return <LoadError area="billing" reset={reset} />;
}
