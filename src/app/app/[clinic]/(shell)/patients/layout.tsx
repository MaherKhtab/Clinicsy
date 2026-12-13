import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";

/** The patient pages use next-intl (messages/pt, plus app.status for appointment states), like the appointment pages. */
export default function PatientsLayout({ children }: { children: ReactNode }) {
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
