import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/logo";
import { LanguageSwitch } from "@/features/clinic-app/language-switch";
import { testimonials } from "../testimonials/data";
import { navAnchors } from "./header";

/**
 * Clinicsy's social accounts. Empty until the real profile addresses are known:
 * the "Follow us" column only appears once at least one is filled in.
 */
const social: { name: string; href: string }[] = [];

/** Company pages. What clinics say appears once real reviews exist, so nobody lands on an empty page from here. */
const company = [
  ...(testimonials.length > 0 ? ([["testimonials", "/testimonials"]] as const) : []),
  ["about_us", "/about"],
  ["resources", "/resources"],
  ["blog", "/resources/blog"],
  ["partners", "/partners"],
  ["support", "/services/support"],
  ["contact", "/contact"],
] as const;

/** Legal pages: /legal (imprint, privacy, terms) and /cookies (not built yet). */
const legal = [
  ["imprint", "/legal#imprint"],
  ["privacy", "/legal#privacy"],
  ["terms", "/legal#terms"],
  ["cookies", "/cookies"],
] as const;

/** Footer of every public page: the name large, then one row of links per topic, social accounts and language. */
export async function HomeFooter({ base = "" }: { base?: string } = {}) {
  const [t, nav] = await Promise.all([getTranslations("site.footer"), getTranslations("site.nav")]);
  const groups = [
    { id: "product", links: [...navAnchors.map((id) => ({ label: nav(id), href: id === "pricing" ? "/pricing" : `${base}#${id}` })), { label: t("solutions"), href: "/solutions" }, { label: t("services"), href: "/services" }, { label: t("faq"), href: "/faq" }] },
    { id: "company", links: company.map(([key, href]) => ({ label: t(key), href })) },
    { id: "legal", links: legal.map(([key, href]) => ({ label: t(key), href })) },
  ] as const;
  const row = "grid gap-x-12 gap-y-1 border-t border-line py-5 md:grid-cols-[3fr_9fr]";
  const link = "inline-flex min-h-11 items-center whitespace-nowrap text-muted underline-offset-4 transition-colors hover:text-ink hover:underline";
  return (
    <footer className="bg-ground">
      <div className="mx-auto max-w-6xl px-5 pt-14 pb-6">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6 pb-12">
          <div>
            <Link href="/" aria-label={nav("home")} className="flex w-fit items-center gap-4 rounded-xl text-5xl font-semibold tracking-tight md:text-7xl">
              <Logo className="size-12 md:size-16" />
              <span>Clinicsy</span>
            </Link>
            <p className="mt-4 max-w-[44ch] leading-relaxed text-muted">{t("about")}</p>
          </div>
          <div>
            <h2 className="text-sm text-muted">{t("language")}</h2>
            <LanguageSwitch className="mt-2 w-fit border border-line" />
          </div>
        </div>
        {groups.map(({ id, links }) => (
          <nav key={id} aria-labelledby={`footer-${id}`} className={row}>
            <h2 id={`footer-${id}`} className="flex min-h-11 items-center font-semibold">{t(id)}</h2>
            <ul className="flex flex-wrap gap-x-7">
              {links.map(({ label, href }) => <li key={href}><Link href={href} className={link}>{label}</Link></li>)}
            </ul>
          </nav>
        ))}
        {social.length > 0 && (
          <nav aria-labelledby="footer-social" className={row}>
            <h2 id="footer-social" className="flex min-h-11 items-center font-semibold">{t("follow")}</h2>
            <ul className="flex flex-wrap gap-x-7">
              {social.map((s) => <li key={s.href}><a href={s.href} rel="me noopener" target="_blank" className={link}>{s.name}</a></li>)}
            </ul>
          </nav>
        )}
        <p className="border-t border-line pt-6 text-sm text-muted">{t("rights", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
