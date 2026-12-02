import { CreditCard, Inbox, MailCheck, Settings2, ShieldCheck, CalendarDays, CircleCheck, Trash2, Info } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { TRIAL_DAYS } from "@/modules/clinics/service";
import { RETENTION } from "@/modules/maintenance/service";
import { REMINDER_LEAD_MS } from "@/modules/notifications/queue";
import { ContactForm } from "../contact/contact-form";
import { wrap } from "../home/ui";
import { PageHead, Questions, h2 } from "./shared";

const features = [
  ["setup", Settings2],
  ["daily", CalendarDays],
  ["billing", CreditCard],
  ["privacy", ShieldCheck],
] as const;

/** The request's real path: contact_messages.status new → answered → closed, then deleted by the retention job. */
const timeline = [
  ["sent", Inbox],
  ["answered", MailCheck],
  ["closed", CircleCheck],
  ["deleted", Trash2],
] as const;

/** Support questions, taken from the /faq texts so the answers stay the same in both places. */
const faqItems = [
  ["site", "domain"],
  ["booking", "change"],
  ["team", "mfa"],
  ["billing", "cancel"],
  ["data", "move"],
  ["data", "erase"],
] as const;

/**
 * /services/support (sitemap: support features, support FAQs, contact support, customer support timeline).
 * The form goes to contact_messages with topic "support"; a signed-in sender is linked by session.
 */
export async function SupportPage({ defaults }: { defaults?: { fullName: string; email: string } }) {
  const [t, faq] = await Promise.all([getTranslations("services.support"), getTranslations("faq")]);
  const vars = { trialDays: TRIAL_DAYS, reminderHours: Math.round(REMINDER_LEAD_MS / 3_600_000) };
  return (
    <>
      <PageHead title={t("title")} lead={t("lead")} />

      <section aria-labelledby="sf-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="sf-title" className={h2}>{t("features.title")}</h2>
          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(([key, Icon]) => (
              <li key={key} className="rounded-3xl border border-line bg-ground p-7">
                <Icon className="size-6 text-primary" aria-hidden="true" />
                <h3 className="mt-5 text-lg font-semibold">{t(`features.items.${key}.name`)}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`features.items.${key}.text`)}</p>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex gap-3 rounded-2xl bg-sky/40 px-5 py-4 leading-relaxed"><Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />{t("features.patients")}</p>
        </div>
      </section>

      <section aria-labelledby="sfaq-title" className="py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16")}>
          <div>
            <h2 id="sfaq-title" className={h2}>{t("faq.title")}</h2>
            <Link href="/faq" className="mt-5 inline-block font-medium text-primary underline-offset-4 hover:underline">{t("faq.all")}</Link>
          </div>
          <Questions
            items={faqItems.map(([g, i]) => {
              const link = faq.has(`groups.${g}.items.${i}.link`) ? (faq.raw(`groups.${g}.items.${i}.link`) as { href: string; label: string }) : undefined;
              return { id: `${g}-${i}`, q: faq(`groups.${g}.items.${i}.q`), a: faq(`groups.${g}.items.${i}.a`, vars), link };
            })}
          />
        </div>
      </section>

      <section id="request" aria-labelledby="sc-title" className="scroll-mt-18 border-y border-line bg-paper py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-14")}>
          <div>
            <h2 id="sc-title" className={h2}>{t("contact.title")}</h2>
            <p className="mt-4 max-w-[44ch] text-lg leading-relaxed text-muted">{t("contact.text")}</p>
          </div>
          <ContactForm variant="support" defaults={defaults} />
        </div>
      </section>

      <section aria-labelledby="tl-title" className="py-20 md:py-24">
        <div className={wrap}>
          <h2 id="tl-title" className={h2}>{t("timeline.title")}</h2>
          <ol className="mt-12 grid gap-8 md:grid-cols-4 md:gap-5">
            {timeline.map(([key, Icon], i) => (
              <li key={key} className="relative flex gap-4 md:block">
                {/* The connecting line: down the side on phones, across on wider screens. */}
                {i < timeline.length - 1 && <span aria-hidden="true" className={cn("absolute start-6 top-12 -bottom-8 w-px md:start-12 md:-end-5 md:top-6 md:bottom-auto md:h-px md:w-auto", i < 2 ? "bg-primary" : "bg-line")} />}
                <span className={cn("relative grid size-12 shrink-0 place-items-center rounded-full", key === "deleted" ? "border border-line bg-paper text-muted" : "bg-primary text-on-primary")}><Icon className="size-5" aria-hidden="true" /></span>
                <span className="md:mt-5 md:block">
                  <h3 className="text-lg font-semibold">{t(`timeline.steps.${key}.name`)}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{t(`timeline.steps.${key}.text`, { days: RETENTION.closedContactMessagesDays })}</p>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
