import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Section, cta, withAddress, wrap } from "./ui";

const measures = ["tenant", "mfa", "passwords", "links", "roles", "logs"] as const;

/**
 * 6. The questions a clinic asks before signing up: how patient data is protected, then billing, domain, data, cancelling.
 * Security lists only measures that exist in the code and are covered by tests (docs/SECURITY.md); no certificates
 * or audits are claimed. FAQ answers match what the backend does today.
 */
export async function Trust() {
  const [s, t, all] = await Promise.all([getTranslations("site.security"), getTranslations("site.faq"), getTranslations("faq")]);
  return (
    <Section id="security">
      <div className="grid gap-x-16 gap-y-16 lg:grid-cols-2">
        <div>
          <h2 id="security-title" className="home-section">{s("title")}</h2>
          <p className="mt-4 max-w-[52ch] text-lg leading-relaxed">{s("lead")}</p>
          <ul className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2">
            {measures.map((id) => (
              <li key={id}>
                <h3 className="text-lg font-semibold">{s(`items.${id}.name`)}</h3>
                <p className="mt-1 leading-relaxed">{s(`items.${id}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
        <section id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title" className="home-section">{t("title")}</h2>
          <div className="mt-8 border-t border-field">
            {(["plan", "domain", "data", "cancel"] as const).map((id, i) => (
              <details key={id} open={i === 0} className="group border-b border-field">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
                  {t(`items.${id}.q`)}
                  <ChevronDown className="size-5 shrink-0 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <p className="max-w-[60ch] pb-6 leading-relaxed">{withAddress(t(`items.${id}.a`))}</p>
              </details>
            ))}
          </div>
          <Link href="/faq" className={cta("quiet", "mt-8 hover:bg-paper/50 active:bg-paper")}>{all("all")}</Link>
        </section>
      </div>
    </Section>
  );
}

/** 7. Last call to sign up: /signup, which leads to clinic setup (/onboarding) after a successful sign-up. */
export async function Close({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations("site.close");
  return (
    <section id="start" aria-labelledby="start-title" className="sea home-band">
      <div className={`${wrap} grid gap-x-12 gap-y-6 lg:grid-cols-[7fr_5fr] lg:items-end`}>
        <h2 id="start-title" className="home-display max-w-[16ch]">{t("title")}</h2>
        <div>
          <p className="max-w-[48ch] text-lg leading-relaxed text-muted">{t("text")}</p>
          <div className="mt-8 flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
            {signedIn ? (
              <Link href="/app" className={cta("primary", "px-6")}>{t("dashboard")}</Link>
            ) : (
              <>
                <Link href="/signup" className={cta("primary", "px-6")}>{t("start")}</Link>
                <Link href="/login" className={cta("quiet", "px-6")}>{t("signIn")}</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
