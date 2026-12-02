import { CalendarCheck, CreditCard, FileJson, Globe, Hourglass, LayoutTemplate, MoveRight, Palette, Repeat } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { subdomainUrl } from "@/modules/domains/service";
import { ContactForm } from "../contact/contact-form";
import { wrap } from "../home/ui";
import { PageHead, h2 } from "./shared";

const benefits = [
  ["one", CalendarCheck],
  ["brand", Palette],
  ["data", Repeat],
  ["pay", CreditCard],
] as const;

/** Only what the code connects with today: domains (modules/domains), the public booking page (/site/[slug]/book), Stripe (billing), patient export (JSON). */
const supported = [
  ["domain", Globe],
  ["website", LayoutTemplate],
  ["stripe", CreditCard],
  ["export", FileJson],
] as const;

/**
 * /services/integration (sitemap: integration benefits, supported software, contact for integration).
 * Requests go to contact_messages with topic "integration" and the system's name.
 */
export async function IntegrationPage({ defaults }: { defaults?: { fullName: string; email: string } }) {
  const t = await getTranslations("services.integration");
  const bookingUrl = `${subdomainUrl("your-clinic").replace(/^https?:\/\//, "")}/book`;
  return (
    <>
      <PageHead title={t("title")} lead={t("lead")} />

      <section aria-labelledby="benefits-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="benefits-title" className={h2}>{t("benefits.title")}</h2>
          <ul className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {benefits.map(([key, Icon]) => (
              <li key={key} className="flex gap-5">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sky text-primary"><Icon className="size-6" aria-hidden="true" /></span>
                <span>
                  <h3 className="text-lg font-semibold">{t(`benefits.items.${key}.name`)}</h3>
                  <p className="mt-1.5 max-w-[46ch] leading-relaxed text-muted">{t(`benefits.items.${key}.text`)}</p>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="supported-title" className="py-20 md:py-24">
        <div className={wrap}>
          <h2 id="supported-title" className={h2}>{t("supported.title")}</h2>
          <ul className="mt-12 grid gap-5 md:grid-cols-2">
            {supported.map(([key, Icon]) => (
              <li key={key} className="flex flex-col rounded-3xl border border-line bg-paper p-7">
                <div className="flex items-center gap-4">
                  <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ground text-primary ring-1 ring-line"><Icon className="size-6" aria-hidden="true" /></span>
                  <span>
                    <h3 className="text-lg font-semibold">{t(`supported.items.${key}.name`)}</h3>
                    <span className="text-sm text-muted">{t(`supported.items.${key}.kind`)}</span>
                  </span>
                </div>
                <p className="mt-4 leading-relaxed text-muted">{t(`supported.items.${key}.text`)}</p>
                {key === "website" && (
                  <p className="mt-5 flex flex-wrap items-center gap-2 text-sm">
                    <span className="rounded-lg border border-line bg-ground px-3 py-1.5">{t("supported.bookingUrl")}</span>
                    <MoveRight className="size-4 text-primary rtl:-scale-x-100" aria-hidden="true" />
                    <code dir="ltr" className="rounded-lg bg-sky/50 px-3 py-1.5 text-primary">{bookingUrl}</code>
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-4 rounded-3xl border border-dashed border-line p-7">
            <Hourglass className="mt-0.5 size-6 shrink-0 text-muted" aria-hidden="true" />
            <p className="leading-relaxed"><span className="font-semibold">{t("supported.notYet")}:</span> <span className="text-muted">{t("supported.notYetText")}</span></p>
          </div>
        </div>
      </section>

      <section id="request" aria-labelledby="ic-title" className="scroll-mt-18 border-t border-line bg-paper py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-14")}>
          <div>
            <h2 id="ic-title" className={h2}>{t("contact.title")}</h2>
            <p className="mt-4 max-w-[44ch] text-lg leading-relaxed text-muted">{t("contact.text")}</p>
          </div>
          <ContactForm variant="integration" defaults={defaults} />
        </div>
      </section>
    </>
  );
}
