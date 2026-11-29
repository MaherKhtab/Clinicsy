import Link from "next/link";
import { ErrorState } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";
import { verifyEmail } from "@/modules/auth/service";

export const dynamic = "force-dynamic";

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const { t } = await getI18n();
  let ok = false;
  if (token) {
    try {
      await verifyEmail(token);
      ok = true;
    } catch {
      ok = false;
    }
  }
  return ok ? (
    <div className="space-y-4">
      <p className="alert-success">{t("auth.verified")}</p>
      <Link className="btn-primary" href="/app">{t("common.next")}</Link>
    </div>
  ) : (
    <ErrorState text={t("error.INVALID_TOKEN")} />
  );
}
