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
 * Its buttons are outlined: the one filled button on a screen belongs to the page.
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
    <header className="sticky top-0 z-30 border-b border-line/70 bg-ground">
      <div className="mx-auto flex h-18 max-w-6xl items-center gap-8 px-5">
        <Link href="/" aria-label={t("home")} className="flex min-h-11 shrink-0 items-center gap-2 rounded-xl text-lg font-semibold">
          <Logo className="size-9" />
          <span>Clinicsy</span>
        </Link>
        <nav aria-label={t("label")} className="hidden lg:block">
          <ul className="flex gap-1">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="relative inline-flex min-h-11 items-center rounded-lg px-3 whitespace-nowrap text-muted transition-colors after:absolute after:inset-x-3 after:bottom-2 after:h-px after:origin-left after:scale-x-0 after:bg-primary after:transition-transform motion-reduce:after:transition-none hover:text-ink hover:after:scale-x-100 rtl:after:origin-right">{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ms-auto flex items-center gap-2">
          {actions.map((a) => (
            <Link key={a.href} href={a.href} className={cta("quiet", cn("hidden lg:inline-flex", !a.primary && "border-transparent"))}>{a.label}</Link>
          ))}
          <MobileMenu labels={{ menu: t("menu"), close: t("close"), nav: t("label") }} links={links} actions={actions} />
        </div>
      </div>
    </header>
  );
}

