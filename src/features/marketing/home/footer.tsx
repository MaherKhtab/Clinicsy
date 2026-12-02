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

/** 12. Footer: product links, legal links, social accounts and language. */
export async function HomeFooter({ base = "" }: { base?: string } = {}) {
  const [t, nav] = await Promise.all([getTranslations("site.footer"), getTranslations("site.nav")]);
  const link = "relative w-fit text-muted transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform hover:text-ink hover:after:scale-x-100 rtl:after:origin-right";
  return (
    <footer className="border-t border-line bg-ground">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1.1fr]">
        <div>
          <Link href="/" aria-label={nav("home")} className="flex w-fit items-center gap-2.5 rounded-xl text-lg font-semibold">
            <Logo className="size-9" />
            <span>Clinicsy</span>
          </Link>
          <p className="mt-4 max-w-[34ch] leading-relaxed text-muted">{t("about")}</p>
        </div>
        <nav aria-labelledby="footer-product">
          <h2 id="footer-product" className="font-semibold">{t("product")}</h2>
          <ul className="mt-4 grid gap-3">
            {navAnchors.map((id) => <li key={id}><a href={id === "pricing" ? "/pricing" : `${base}#${id}`} className={link}>{nav(id)}</a></li>)}
            <li><Link href="/solutions" className={link}>{t("solutions")}</Link></li>
            <li><Link href="/services" className={link}>{t("services")}</Link></li>
            <li><Link href="/faq" className={link}>{t("faq")}</Link></li>
          </ul>
        </nav>
        <nav aria-labelledby="footer-company">
          <h2 id="footer-company" className="font-semibold">{t("company")}</h2>
          <ul className="mt-4 grid gap-3">
            {company.map(([key, href]) => <li key={key}><Link href={href} className={link}>{t(key)}</Link></li>)}
          </ul>
        </nav>
        <nav aria-labelledby="footer-legal">
          <h2 id="footer-legal" className="font-semibold">{t("legal")}</h2>
          <ul className="mt-4 grid gap-3">
            {legal.map(([key, href]) => <li key={key}><Link href={href} className={link}>{t(key)}</Link></li>)}
          </ul>
        </nav>
        <div className="grid content-start gap-8">
          <div>
            <h2 className="font-semibold">{t("language")}</h2>
            <LanguageSwitch className="mt-4 w-fit border border-line" />
          </div>
          {social.length > 0 && (
            <nav aria-labelledby="footer-social">
              <h2 id="footer-social" className="font-semibold">{t("follow")}</h2>
              <ul className="mt-4 grid gap-3">
                {social.map((s) => <li key={s.href}><a href={s.href} rel="me noopener" target="_blank" className={link}>{s.name}</a></li>)}
              </ul>
            </nav>
          )}
        </div>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-5 py-6 text-sm text-muted">{t("rights", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
