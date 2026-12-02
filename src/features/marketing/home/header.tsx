import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/logo";
import { cn } from "@/lib/utils";
import { MobileMenu } from "../mobile-menu";
import { cta } from "./ui";

/** Page sections the navigation points to. */
export const navAnchors = ["features", "specialties", "pricing"] as const;

/**
 * 1. Navigation: logo, Features, Specialties, Pricing, Sign in, Create your website.
 * Sign in → /login and Create your website → /signup (then /onboarding) are the real backend pages.
 */
export async function HomeHeader({ signedIn, base = "" }: { signedIn: boolean; base?: string }) {
  const t = await getTranslations("site.nav");
  // On Home, Pricing scrolls to its section; elsewhere it opens the /pricing page.
  const links = navAnchors.map((id) => ({ href: id === "pricing" && base ? "/pricing" : `${base}#${id}`, label: t(id) }));
  const actions = signedIn
    ? [{ href: "/app", label: t("dashboard"), primary: true }]
    : [{ href: "/login", label: t("signIn") }, { href: "/signup", label: t("create"), primary: true }];
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-ground/90 backdrop-blur-md">
      <div className="mx-auto flex h-18 max-w-6xl items-center gap-8 px-5">
        <Link href="/" aria-label={t("home")} className="flex shrink-0 items-center gap-2.5 rounded-xl text-lg font-semibold">
          <Logo className="size-9" />
          <span>Clinicsy</span>
        </Link>
        <nav aria-label={t("label")} className="hidden md:block">
          <ul className="flex gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="relative rounded-lg px-3 py-2 text-muted transition-colors after:absolute after:inset-x-3 after:bottom-1 after:h-px after:origin-left after:scale-x-0 after:bg-primary after:transition-transform hover:text-ink hover:after:scale-x-100 rtl:after:origin-right">{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          {actions.map((a) => (
            <Link key={a.href} href={a.href} className={cta(a.primary ? "primary" : "quiet", cn("hidden md:inline-flex", !a.primary && "border-transparent"))}>{a.label}</Link>
          ))}
          <MobileMenu labels={{ menu: t("menu"), close: t("close"), nav: t("label") }} links={links} actions={actions} />
        </div>
      </div>
    </header>
  );
}

