import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Empty } from "@/components/ui/panel";
import { Status, type Tone } from "@/components/ui/status";
import { LinkPending } from "@/features/owner-shell/link-pending";
import type { Format } from "@/features/overview/format";
import { cn } from "@/lib/utils";
import { paymentState, type Invoice, type Payment, type Subscription } from "./model";

export const sections = ["plans", "subscriptions", "invoices", "payments"] as const;
export type Section = (typeof sections)[number];
export const textLink = "underline-offset-4 hover:underline";

export function BillingHead({ current, demo }: { current: Section; demo: boolean }) {
  const t = useTranslations();
  return (
    <>
      <h1 className="text-3xl font-semibold">{t(`billing.nav.${current}`)}</h1>
      <p className="mt-1 max-w-[65ch] text-muted">
        {demo && <strong className="me-2 rounded-md bg-warn px-2 py-0.5 font-medium text-warn-ink">{t("overview.source.demo")}</strong>}
        {t(`billing.sub.${current}`)}
      </p>
      <nav aria-label={t("billing.nav.label")} className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-paper p-1 sm:flex">
        {sections.map((s) => (
          <Link
            key={s}
            href={`/owner/${s}`}
            aria-current={s === current ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 items-center justify-center rounded-lg px-4 transition-colors sm:px-5",
              s === current ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink active:bg-sky",
            )}
          >
            {t(`billing.nav.${s}`)}
            <span className="absolute inset-x-0 bottom-2 flex"><LinkPending /></span>
          </Link>
        ))}
      </nav>
    </>
  );
}

/** إطار النتائج المشترك: العدد، مسح الفلاتر، والفراغ بسببه. */
export function Results({ total, filtered, base, none, f, children }: { total: number; filtered: boolean; base: string; none: string; f: Format; children: ReactNode }) {
  const t = useTranslations();
  return (
    <section aria-labelledby="results" className="mt-4 rounded-2xl bg-paper p-5 sm:p-6">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="results" aria-live="polite" className="text-lg font-semibold">{t("clinics.filters.found", { v: f.number(total) })}</h2>
        {filtered && <Link href={base} className={cn("-my-2.5 inline-flex min-h-11 items-center text-primary", textLink)}>{t("clinics.filters.reset")}</Link>}
      </div>
      {total ? children : <Empty>{filtered ? t("billing.filters.empty") : none}</Empty>}
    </section>
  );
}

const invoiceTone: Record<Invoice["status"], Tone> = { paid: "good", awaiting: "pending", overdue: "bad", failed: "bad", refunded: "off" };
const payTone: Record<Subscription["payment"], Tone> = { paid: "good", awaiting: "pending", late: "bad", none: "off" };
const stateTone: Record<ReturnType<typeof paymentState>, Tone> = { confirmed: "good", awaiting: "pending", failed: "bad" };

export function InvoiceBadge({ value }: { value: Invoice["status"] }) {
  return <Status tone={invoiceTone[value]}>{useTranslations("billing.invoiceStatus")(value)}</Status>;
}
export function PayBadge({ value }: { value: Subscription["payment"] }) {
  return <Status tone={payTone[value]}>{useTranslations("billing.payment")(value)}</Status>;
}
export function PaymentStateBadge({ payment }: { payment: Payment }) {
  const state = paymentState(payment);
  return <Status tone={stateTone[state]}>{useTranslations("billing.paymentState")(state)}</Status>;
}

export function TaxText({ invoice, f }: { invoice: Invoice; f: Format }) {
  const t = useTranslations("billing.tax");
  const { treatment, rate, taxCents } = invoice.tax;
  return (
    <>
      {t(treatment, { rate: f.number(rate ?? 0) })}
      {taxCents !== null && <>: <bdi>{f.cents(taxCents, invoice.currency)}</bdi></>}
    </>
  );
}

/** محاولة دفع مع الدليل عليها. */
export function AttemptRow({ payment: p, f }: { payment: Payment; f: Format }) {
  const t = useTranslations("billing");
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0">
      <span className="min-w-0 flex-1 basis-60">
        <span className="block break-all"><bdi>{p.reference}</bdi></span>
        <span className="block text-sm text-muted">{p.reason ? t(`reason.${p.reason}`) : p.event ? t("payments.verified", { at: f.stamp(p.event.verifiedAt) }) : t("event.returned")}</span>
      </span>
      <time dateTime={p.at} className="text-sm text-muted">{f.stamp(p.at)}</time>
      <PaymentStateBadge payment={p} />
    </li>
  );
}
