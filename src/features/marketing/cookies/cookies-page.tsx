import { Lock } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { wrap } from "../home/ui";
import { LEGAL_UPDATED } from "../legal/company";
import { COOKIES } from "./cookies";

/** /cookies (sitemap: header, cookie policy, footer). The list comes from ./cookies.ts, which follows the code. */
export async function CookiesPage() {
  const [t, locale] = await Promise.all([getTranslations("cookies"), getLocale()]);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(LEGAL_UPDATED));
  const blocks = t.raw("blocks") as { h: string; p: string[] }[];
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const summary = [
    [t("summary.count"), String(COOKIES.length)],
    [t("summary.tracking"), t("summary.none")],
    [t("summary.banner"), t("summary.no")],
  ] as const;

  return (
    <div className={cn(wrap, "py-14 lg:py-20")}>
      <header className="max-w-3xl">
        <h1 className="fy-rise text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
        <p className="fy-rise mt-5 max-w-[60ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
        <p className="fy-rise mt-4 text-sm text-muted" style={step(2)}><time dateTime={LEGAL_UPDATED}>{t("updated", { date })}</time></p>
      </header>

      <dl className="mt-12 grid gap-4 sm:grid-cols-3">
        {summary.map(([k, v]) => (
          <div key={k} className="rounded-3xl border border-line bg-paper p-6">
            <dt className="text-muted">{k}</dt>
            <dd className="mt-2 text-4xl font-semibold tracking-tight tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="cookie-table-title" className="mt-16">
        <h2 id="cookie-table-title" className="text-2xl font-semibold md:text-3xl">{t("table.title")}</h2>
        <div className="mt-6 overflow-hidden rounded-3xl border border-line bg-paper">
          <table className="w-full text-start">
            <thead className="hidden bg-ground text-sm text-muted md:table-header-group">
              <tr>
                <th scope="col" className="px-6 py-3 text-start font-medium">{t("table.name")}</th>
                <th scope="col" className="px-6 py-3 text-start font-medium">{t("table.purpose")}</th>
                <th scope="col" className="px-6 py-3 text-start font-medium">{t("table.set")}</th>
                <th scope="col" className="px-6 py-3 text-start font-medium">{t("table.duration")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {COOKIES.map((c) => (
                <tr key={c.name} className="grid gap-2 px-6 py-5 md:table-row md:p-0">
                  <th scope="row" className="text-start font-normal md:px-6 md:py-5 md:align-top">
                    <code dir="ltr" className="rounded-lg bg-sky/50 px-2 py-1 text-sm text-primary">{c.name}</code>
                    {c.httpOnly && <span className="mt-2 flex items-center gap-1.5 text-xs text-muted"><Lock className="size-3.5" aria-hidden="true" />{t("table.httpOnly")}</span>}
                  </th>
                  <td className="leading-relaxed md:px-6 md:py-5 md:align-top">{t(`rows.${c.key}.purpose`)}</td>
                  <td className="leading-relaxed text-muted md:px-6 md:py-5 md:align-top"><span className="font-medium text-ink md:hidden">{t("table.set")}: </span>{t(`rows.${c.key}.set`)}</td>
                  <td className="font-medium tabular-nums md:px-6 md:py-5 md:align-top md:whitespace-nowrap"><span className="font-normal text-muted md:hidden">{t("table.duration")}: </span>{t("table.days", { n: c.days })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ol className="mt-16 grid max-w-[70ch] gap-9">
        {blocks.map((b, i) => (
          <li key={b.h}>
            <h2 className="flex gap-3 text-xl font-semibold"><span className="text-primary tabular-nums">{i + 1}.</span>{b.h}</h2>
            <div className="mt-3 grid gap-3 leading-relaxed">{b.p.map((p) => <p key={p}>{p}</p>)}</div>
          </li>
        ))}
      </ol>

      <p className="mt-12 max-w-[70ch] rounded-2xl bg-sky/40 px-5 py-4 leading-relaxed">
        <Link href="/legal#privacy" className="font-medium text-primary underline-offset-4 hover:underline">{t("privacy")}</Link>
      </p>
    </div>
  );
}
