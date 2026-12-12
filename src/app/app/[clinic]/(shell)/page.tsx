import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { eq } from "drizzle-orm";
import { CheckCircle2, MessageCircle } from "lucide-react";
import { can } from "@/modules/rbac/policy";
import { getEntitlements } from "@/modules/billing/entitlements";
import { requireUser } from "@/modules/auth/session";
import { withTenant } from "@/lib/db/tenant";
import { websiteConfigs } from "@/lib/db/schema";
import { cn } from "@/lib/utils";
import { cta } from "@/features/marketing/home/ui";
import { pageContext } from "@/app/app/[clinic]/_page";
import { WHATSAPP_NUMBER, siteStatus, whatsappHref } from "./home";
import { DomainArt, SiteArt } from "./home-art";

const enter = (i: number) => ({ "--i": i }) as CSSProperties;

function TaskCard({ i, art, title, text, action }: { i: number; art: ReactNode; title: string; text: string; action: ReactNode }) {
  return (
    <section className="motion-safe:fy-enter flex flex-col rounded-3xl border border-line bg-paper p-3" style={enter(i)}>
      <div className="grid h-44 place-items-center overflow-hidden rounded-2xl bg-ground">{art}</div>
      <div className="flex flex-1 flex-col px-3 pt-4 pb-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1.5 max-w-[46ch] leading-relaxed text-muted">{text}</p>
        <div className="mt-auto flex justify-end pt-6">{action}</div>
      </div>
    </section>
  );
}

/** Clinic home: site status, welcome, and the first tasks (spec 2026-12-12-clinic-home-design.md). */
export default async function HomePage({ params, searchParams }: { params: Promise<{ clinic: string }>; searchParams: Promise<{ welcome?: string }> }) {
  const [{ ctx, t, base }, user, sp] = await Promise.all([pageContext(params), requireUser(), searchParams]);
  const { ent, published } = await withTenant(ctx, async (tx) => {
    const [cfg] = await tx.select({ v: websiteConfigs.publishedVersionId }).from(websiteConfigs).where(eq(websiteConfigs.clinicId, ctx.clinicId));
    return { ent: await getEntitlements(tx, ctx.clinicId), published: !!cfg?.v };
  });
  const status = siteStatus(ent, published);
  const wa = whatsappHref(WHATSAPP_NUMBER);
  const step = Math.min(ctx.clinic.onboardingStep, 5);

  const statusAction =
    status === "unpaid" && can(ctx, "billing.manage") ? { href: `${base}/billing`, label: t("home.activate") }
    : status === "locked" && can(ctx, "website.edit") ? { href: `${base}/website`, label: t("home.publish") }
    : null;

  return (
    <div className="text-ink">
      <div className="motion-safe:fy-enter mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3" data-testid="site-status">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-2 font-medium">
            <span className={cn("size-2.5 rounded-full", status === "open" ? "bg-good-ink" : "bg-bad-ink")} aria-hidden="true" />
            {t(status === "open" ? "home.open" : "home.locked")}
          </span>
          {statusAction && (
            <Link href={statusAction.href} className="rounded-full bg-ink px-3.5 py-1.5 text-sm font-semibold text-paper transition-[translate,opacity] hover:-translate-y-px hover:opacity-90 active:translate-y-0">
              {statusAction.label}
            </Link>
          )}
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted">{t("home.question")}</span>
          {wa ? (
            <a href={wa} target="_blank" rel="noreferrer" className={cta("quiet", "min-h-9 gap-1.5 px-3.5 text-sm")}>
              <MessageCircle className="size-4" aria-hidden="true" />{t("home.whatsapp")}
            </a>
          ) : (
            <button type="button" disabled title={t("home.whatsappSoon")} className={cta("quiet", "min-h-9 gap-1.5 px-3.5 text-sm")}>
              <MessageCircle className="size-4" aria-hidden="true" />{t("home.whatsapp")}
            </button>
          )}
        </div>
      </div>

      <header className="motion-safe:fy-enter mb-6" style={enter(1)}>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance">{t("home.welcome", { name: user.fullName })}</h1>
        <p className="mt-2 max-w-[60ch] text-lg text-muted">{t("home.lead")}</p>
      </header>

      {sp.welcome && (
        <p role="status" className="motion-safe:fy-enter mb-5 flex items-center gap-3 rounded-2xl bg-good px-5 py-4 font-medium text-good-ink">
          <CheckCircle2 className="size-5 shrink-0" aria-hidden="true" />
          {t("onb.done")}
        </p>
      )}

      {!ctx.clinic.onboardingCompletedAt && can(ctx, "settings.manage") && (
        <div className="motion-safe:fy-enter mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-paper p-5" style={enter(2)}>
          <div className="min-w-0 flex-1">
            <p className="font-medium">{t("onb.title")} — {t("onb.step", { n: step })}</p>
            <div className="mt-3 flex max-w-xs gap-1.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= step ? "bg-primary" : "bg-sky"}`} />)}
            </div>
          </div>
          <Link href={`${base}/onboarding`} className={cta("primary")}>{t("onb.resume")}</Link>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {can(ctx, "website.edit") && (
          <TaskCard i={3} art={<SiteArt />} title={t("home.site.title")} text={t("home.site.text")}
            action={<Link href={`${base}/website`} className={cta("quiet", "min-h-10 rounded-full px-4")}>{t("home.site.cta")}</Link>} />
        )}
        {can(ctx, "website.publish") && (
          <TaskCard i={4} art={<DomainArt />} title={t("home.domain.title")} text={t("home.domain.text")}
            action={<Link href={`${base}/domains`} className={cta("quiet", "min-h-10 rounded-full px-4")}>{t("home.domain.cta")}</Link>} />
        )}
      </div>
    </div>
  );
}
