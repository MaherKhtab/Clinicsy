import { ChevronDown, KeyRound, Link2, LockKeyhole, ScrollText, ShieldCheck, UsersRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Heading, Screen, cta } from "./ui";

const measures = [
  ["tenant", ShieldCheck],
  ["mfa", KeyRound],
  ["passwords", LockKeyhole],
  ["links", Link2],
  ["roles", UsersRound],
  ["logs", ScrollText],
] as const;

/**
 * 9. Trust and security: only measures that exist in the code and are covered by tests (docs/SECURITY.md).
 * No certificates or audits are claimed.
 */
export async function Security() {
  const t = await getTranslations("site.security");
  return (
    <Screen id="security" tone="ink">
      <div className="grid gap-12 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <Heading id="security" title={t("title")} lead={t("lead")} tone="ink" />
        <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
          {measures.map(([id, Icon]) => (
            <li key={id}>
              <span className="grid size-11 place-items-center rounded-xl bg-ground/10 text-sky"><Icon className="size-5" aria-hidden="true" /></span>
              <h3 className="mt-4 text-lg font-semibold">{t(`items.${id}.name`)}</h3>
              <p className="mt-1.5 leading-relaxed text-ground/75">{t(`items.${id}.text`)}</p>
            </li>
          ))}
        </ul>
      </div>
    </Screen>
  );
}

/** 10. FAQ: subscription, domain, moving data, cancelling. Answers match what the backend does today. */
export async function Faq() {
  const [t, all] = await Promise.all([getTranslations("site.faq"), getTranslations("faq")]);
  return (
    <Screen id="faq">
      <div className="grid gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
        <div>
          <Heading id="faq" title={t("title")} />
          <Link href="/faq" className={cta("quiet", "mt-8")}>{all("all")}</Link>
        </div>
        <div className="border-t border-line">
          {(["plan", "domain", "data", "cancel"] as const).map((id, i) => (
            <details key={id} open={i === 0} className="group border-b border-line">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg font-medium [&::-webkit-details-marker]:hidden">
                {t(`items.${id}.q`)}
                <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="max-w-[60ch] pb-6 leading-relaxed text-muted">{t(`items.${id}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </Screen>
  );
}

/** 11. Last call to sign up: /signup, which leads to clinic setup (/onboarding) after a successful sign-up. */
export async function Close({ signedIn }: { signedIn: boolean }) {
  const t = await getTranslations("site.close");
  return (
    <Screen id="start" tone="paper">
      <div className="mx-auto max-w-3xl text-center">
        <h2 id="start-title" className="text-4xl leading-[1.08] font-semibold tracking-tight text-balance md:text-7xl">{t("title")}</h2>
        <p className="mx-auto mt-6 max-w-[48ch] text-lg leading-relaxed text-muted md:text-xl">{t("text")}</p>
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          {signedIn ? (
            <Link href="/app" className={cta("primary", "px-8")}>{t("dashboard")}</Link>
          ) : (
            <>
              <Link href="/signup" className={cta("primary", "px-8")}>{t("start")}</Link>
              <Link href="/login" className={cta("quiet", "px-8")}>{t("signIn")}</Link>
            </>
          )}
        </div>
      </div>
    </Screen>
  );
}
