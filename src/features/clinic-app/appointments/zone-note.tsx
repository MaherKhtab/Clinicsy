"use client";

import { Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

/** يذكر منطقة العيادة دائماً، وينبّه إن كان الجهاز على منطقة أخرى. */
export function ZoneNote({ zone, offset }: { zone: string; offset: string }) {
  const t = useTranslations("appt");
  const [device, setDevice] = useState("");
  useEffect(() => setDevice(Intl.DateTimeFormat().resolvedOptions().timeZone), []);
  return (
    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
      <Globe aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
      <span>{t("zone", { zone: `⁨${zone}⁩`, offset: `⁨${offset}⁩` })}</span>
      {device && device !== zone && <span className="rounded-md bg-warn px-2 text-warn-ink">{t("deviceZone", { zone: `⁨${device}⁩` })}</span>}
    </p>
  );
}
