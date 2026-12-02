import { ArrowUpRight, BookOpenText, Handshake, Mail, UserRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { company } from "../legal/company";
import { wrap } from "../home/ui";
import { ContactForm } from "./contact-form";

/**
 * /contact: the form (saved to contact_messages) beside the three things worth knowing before writing:
 * the FAQ, the partner programme, and that patients should contact their own clinic.
 */
export async function ContactPage({ defaults }: { defaults?: { fullName: string; email: string } }) {
  const t = await getTranslations("contact");
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const link = "mt-3 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline";
  return (
    <div className={cn(wrap, "grid gap-12 py-14 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-20")}>
      <div>
        <h1 className="fy-rise text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
        <p className="fy-rise mt-5 max-w-[48ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>

        <ul className="fy-rise mt-10 grid gap-6" style={step(2)}>
          <li className="flex gap-4">
            <BookOpenText className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-semibold">{t("before.faq.name")}</h2>
              <p className="mt-1 leading-relaxed text-muted">{t("before.faq.text")}</p>
              <Link href="/faq" className={link}>{t("before.faq.link")}<ArrowUpRight className="size-4 rtl:-scale-x-100" aria-hidden="true" /></Link>
            </div>
          </li>
          <li className="flex gap-4">
            <Handshake className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-semibold">{t("before.partners.name")}</h2>
              <p className="mt-1 leading-relaxed text-muted">{t("before.partners.text")}</p>
              <Link href="/partners" className={link}>{t("before.partners.link")}<ArrowUpRight className="size-4 rtl:-scale-x-100" aria-hidden="true" /></Link>
            </div>
          </li>
          <li className="flex gap-4">
            <UserRound className="mt-0.5 size-6 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="font-semibold">{t("before.patients.name")}</h2>
              <p className="mt-1 leading-relaxed text-muted">{t("before.patients.text")}</p>
            </div>
          </li>
        </ul>

        {/* Shown once the real address is set in legal/company.ts. */}
        {company.email && (
          <p className="mt-10 flex items-center gap-3 border-t border-line pt-6">
            <Mail className="size-5 text-primary" aria-hidden="true" />
            {t("email")} <a href={`mailto:${company.email}`} dir="ltr" className="font-medium text-primary underline underline-offset-4">{company.email}</a>
          </p>
        )}
      </div>
      <ContactForm defaults={defaults} />
    </div>
  );
}
