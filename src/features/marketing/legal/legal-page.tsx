import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { SESSION_TTL_MS } from "@/modules/auth/service";
import { TRIAL_DAYS } from "@/modules/clinics/service";
import { RETENTION } from "@/modules/maintenance/service";
import { company, LEGAL_UPDATED } from "./company";
import { LegalToc } from "./toc";
import { wrap } from "../home/ui";

type Block = { h: string; p: string[] };
const DAY = 24 * 60 * 60 * 1000;

/** Replaces {name} in raw message strings (t.raw does not interpolate). */
const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(vars[k] ?? m));

/**
 * /legal: imprint, privacy policy and terms of service in one document.
 * Figures in the text come from the backend constants (trial length, session length, retention periods),
 * so the page changes when the code does. Company details come from ./company.ts.
 */
export async function LegalPage() {
  const [t, locale] = await Promise.all([getTranslations("legal"), getLocale()]);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(LEGAL_UPDATED));

  const missing = <span className="inline-flex rounded-lg border border-dashed border-warn-ink/40 bg-warn px-2 py-0.5 text-sm text-warn-ink">{t("missing")}</span>;
  const value = (v: string | null) => v ?? missing;

  const imprint = (["name", "address", "representative", "email", "register", "vatId", "content"] as const).map((k) => ({
    k,
    v: k === "email" && company.email ? <a href={`mailto:${company.email}`} className="text-primary underline underline-offset-4">{company.email}</a> : value(company[k]),
  }));

  const retention = [
    ["sessions", Math.round(SESSION_TTL_MS / DAY)],
    ["tokens", RETENTION.usedOrExpiredUserTokensDays],
    ["links", RETENTION.expiredAccessTokensDays],
    ["invites", RETENTION.closedInvitationsDays],
    ["jobs", RETENTION.finishedNotificationJobsDays],
    ["webhooks", RETENTION.processedWebhookEventsDays],
    ["partners", RETENTION.declinedPartnerApplicationsDays],
    ["contact", RETENTION.closedContactMessagesDays],
    ["newsletter", RETENTION.unconfirmedNewsletterDays],
  ] as const;

  const privacy = t.raw("privacy.blocks") as Block[];
  const terms = (t.raw("terms.blocks") as Block[]).map((b) => ({ ...b, p: b.p.map((p) => fill(p, { trialDays: TRIAL_DAYS })) }));

  // Extra content after a privacy clause, by its position: recipients (index 3) and retention periods (index 4).
  const after: Record<number, React.ReactNode> = {
    3: (
      <dl className="mt-5 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2">
        {([["hosting", company.hosting], ["email", company.emailProvider]] as const).map(([k, v]) => (
          <div key={k} className="bg-paper p-4">
            <dt className="text-sm text-muted">{t(`privacy.providers.${k}`)}</dt>
            <dd className="mt-1">{value(v)}</dd>
          </div>
        ))}
      </dl>
    ),
    4: (
      <dl className="mt-5 divide-y divide-line rounded-2xl border border-line bg-paper">
        {retention.map(([k, n]) => (
          <div key={k} className="flex items-baseline justify-between gap-6 px-5 py-3">
            <dt>{t(`privacy.retention.${k}`)}</dt>
            <dd className="shrink-0 font-medium tabular-nums">{t("privacy.retention.days", { n })}</dd>
          </div>
        ))}
      </dl>
    ),
  };

  const sections = [
    { id: "imprint", label: t("imprint.title") },
    { id: "privacy", label: t("privacy.title") },
    { id: "terms", label: t("terms.title") },
  ];
  const step = (i: number) => ({ "--i": i }) as React.CSSProperties;

  return (
    <div className={cn(wrap, "grid gap-10 py-14 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 lg:py-20")}>
      <header className="lg:col-span-2">
        <h1 className="fy-rise text-4xl font-semibold tracking-tight text-balance md:text-6xl">{t("title")}</h1>
        <p className="fy-rise mt-5 max-w-[60ch] text-lg leading-relaxed text-muted" style={step(1)}>{t("lead")}</p>
        <p className="fy-rise mt-4 text-sm text-muted" style={step(2)}><time dateTime={LEGAL_UPDATED}>{t("updated", { date })}</time></p>
      </header>

      <aside>
        <LegalToc label={t("toc")} items={sections} extra={{ href: "/cookies", label: t("cookies") }} />
      </aside>

      <div className="grid max-w-[70ch] gap-20">
        <Section id="imprint" title={t("imprint.title")} lead={t("imprint.lead")}>
          <dl className="mt-8 divide-y divide-line rounded-3xl border border-line bg-paper">
            {imprint.map(({ k, v }) => (
              <div key={k} className="grid gap-1 px-6 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
                <dt className="text-muted">{t(`imprint.fields.${k}`)}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="privacy" title={t("privacy.title")} lead={t("privacy.lead")}>
          <Clauses blocks={privacy} after={after} prefix="privacy" />
        </Section>

        <Section id="terms" title={t("terms.title")} lead={t("terms.lead")}>
          <Clauses blocks={terms} prefix="terms" />
        </Section>
      </div>
    </div>
  );
}

function Section({ id, title, lead, children }: { id: string; title: string; lead: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-26">
      <h2 id={`${id}-title`} className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2>
      <p className="mt-3 text-lg leading-relaxed text-muted">{lead}</p>
      {children}
    </section>
  );
}

/** Numbered clauses: a legal text is read and cited in order, so the numbers carry meaning. */
function Clauses({ blocks, after = {}, prefix }: { blocks: Block[]; after?: Record<number, React.ReactNode>; prefix: string }) {
  return (
    <ol className="mt-8 grid gap-9">
      {blocks.map((b, i) => (
        <li key={b.h} id={`${prefix}-${i + 1}`} className="scroll-mt-26">
          <h3 className="flex gap-3 text-xl font-semibold">
            <span className="text-primary tabular-nums">{i + 1}.</span>
            {b.h}
          </h3>
          <div className="mt-3 grid gap-3 leading-relaxed">
            {b.p.map((p) => <p key={p}>{p}</p>)}
          </div>
          {after[i]}
        </li>
      ))}
    </ol>
  );
}
