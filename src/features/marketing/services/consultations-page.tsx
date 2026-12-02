import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { ContactForm } from "../contact/contact-form";
import { wrap } from "../home/ui";
import { PageHead, Questions, h2 } from "./shared";

const steps = ["request", "time", "call", "after"] as const;
const questions = ["free", "account", "prepare", "not"] as const;

/**
 * /services/consultations (sitemap: how consultations work, common questions, request a consultation).
 * The request goes to contact_messages with topic "consultation", team size and preferred time of day.
 */
export async function ConsultationsPage({ defaults }: { defaults?: { fullName: string; email: string } }) {
  const t = await getTranslations("services.consultations");
  return (
    <>
      <PageHead title={t("title")} lead={t("lead")} />

      <section aria-labelledby="how-title" className="border-y border-line bg-paper py-20 md:py-24">
        <div className={wrap}>
          <h2 id="how-title" className={h2}>{t("how.title")}</h2>
          <ol className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s} className="relative rounded-3xl border border-line bg-ground p-7">
                <span className="grid size-10 place-items-center rounded-full bg-primary font-semibold text-on-primary tabular-nums">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold">{t(`how.steps.${s}.name`)}</h3>
                <p className="mt-2 leading-relaxed text-muted">{t(`how.steps.${s}.text`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="cq-title" className="py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-16")}>
          <h2 id="cq-title" className={h2}>{t("faq.title")}</h2>
          <Questions items={questions.map((q) => ({ id: q, q: t(`faq.items.${q}.q`), a: t(`faq.items.${q}.a`) }))} />
        </div>
      </section>

      <section id="request" aria-label={t("request.title")} className="scroll-mt-18 border-t border-line bg-paper py-20 md:py-24">
        <div className={cn(wrap, "grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-14")}>
          <ContactForm variant="consultation" defaults={defaults} />
          <aside aria-labelledby="covers-title" className="h-fit rounded-3xl border border-line bg-ground p-7 lg:sticky lg:top-26">
            <h2 id="covers-title" className="text-lg font-semibold">{t("request.covers")}</h2>
            <ul className="mt-5 grid gap-3.5">
              {(t.raw("request.list") as string[]).map((item) => (
                <li key={item} className="flex gap-3 leading-relaxed"><Check className="mt-1 size-4.5 shrink-0 text-primary" aria-hidden="true" />{item}</li>
              ))}
            </ul>
          </aside>
        </div>
      </section>
    </>
  );
}
