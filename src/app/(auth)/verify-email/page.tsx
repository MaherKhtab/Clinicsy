import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AuthMessage } from "@/features/auth/message";
import { verifyEmail } from "@/modules/auth/service";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("auth.verify"))("meta") };
}

/** The link in the confirmation e-mail. verifyEmail(token) is unchanged. */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const t = await getTranslations("auth.verify");
  let ok = false;
  if (token) {
    try {
      await verifyEmail(token);
      ok = true;
    } catch {
      ok = false;
    }
  }
  return ok
    ? <AuthMessage tone="good" title={t("okTitle")} text={t("okText")} link={{ href: "/app", label: t("continue") }} />
    : <AuthMessage tone="bad" title={t("badTitle")} text={t("badText")} link={{ href: "/login", label: t("signIn") }} />;
}
