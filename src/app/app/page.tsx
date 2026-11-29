import Link from "next/link";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { requireUser } from "@/modules/auth/session";
import { listMyClinics } from "@/modules/rbac/context";
import type { DictKey } from "@/lib/i18n/dictionaries";
import { signOutAction } from "@/app/(auth)/actions";

export const dynamic = "force-dynamic";

export default async function ClinicChooser() {
  const user = await requireUser();
  const { t } = await getI18n();
  const clinics = await listMyClinics(user.id);
  if (clinics.length === 1) redirect(`/app/${clinics[0]!.slug}`);
  return (
    <main className="mx-auto max-w-xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t("nav.switchClinic")}</h1>
        <form action={signOutAction}><button className="btn-secondary">{t("nav.logout")}</button></form>
      </div>
      <ul className="space-y-2">
        {clinics.map((c) => (
          <li key={c.id}>
            <Link href={`/app/${c.slug}`} className="card flex items-center justify-between hover:border-teal-600">
              <span className="font-medium">{c.name}</span>
              <span className="text-sm text-slate-600">{t(`role.${c.roleKey}` as DictKey)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex gap-3">
        <Link href="/onboarding" className="btn-primary">{t("onb.title")}</Link>
        <Link href="/account" className="btn-secondary">{t("mfa.account")}</Link>
        {user.isPlatformAdmin && <Link href="/admin" className="btn-secondary">{t("nav.admin")}</Link>}
      </div>
    </main>
  );
}
