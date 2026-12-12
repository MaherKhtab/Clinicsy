import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

/**
 * The appointment pages share the workspace's wording (messages/appt, next-intl): same cookie for the language,
 * so the texts match the workspace word for word.
 */
export default function AppointmentsLayout({ children }: { children: ReactNode }) {
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
