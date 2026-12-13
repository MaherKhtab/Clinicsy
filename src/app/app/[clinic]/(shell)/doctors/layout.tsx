import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

/** Doctor pages show appointment states with the workspace badge (next-intl, client). */
export default function DoctorsLayout({ children }: { children: ReactNode }) {
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
