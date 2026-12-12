import { KeyRound } from "lucide-react";
import { button } from "@/components/ui/button";

export type SiteClosedTexts = { title: string; soon: string; owner: string; password: string; enter: string };

/**
 * What a visitor sees while a clinic website is locked: "closed for now, opens soon" and a password card for the
 * owner. Presentational only. `action` is left out until the site-lock backend exists (then the future gate in
 * /site/[slug] renders this with a server action that checks the password); without it the form is disabled.
 */
export function SiteClosed({ clinicName, texts, action }: { clinicName: string; texts: SiteClosedTexts; action?: (fd: FormData) => void | Promise<void> }) {
  const initial = clinicName.trim().charAt(0) || "C";
  return (
    <div className="relative grid min-h-[70vh] place-items-center overflow-hidden rounded-3xl bg-ground px-5 py-16 text-ink">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 [background-image:radial-gradient(var(--line)_1px,transparent_1.5px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)]" />
      <div className="relative w-full max-w-md text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary text-2xl font-semibold text-on-primary">{initial}</span>
        <p className="mt-4 font-medium text-muted">{clinicName}</p>
        <h1 className="mt-3 text-4xl leading-tight font-semibold tracking-tight text-balance">{texts.title}</h1>
        <p className="mt-2 text-lg text-muted">{texts.soon}</p>

        <form action={action} className="mt-10 rounded-2xl border border-line bg-paper p-5 text-start shadow-[0_30px_60px_-40px_color-mix(in_oklab,var(--ink)_60%,transparent)]">
          <p className="flex items-center gap-2 font-medium">
            <KeyRound className="size-4 text-primary" aria-hidden="true" />{texts.owner}
          </p>
          <label htmlFor="site-password" className="sr-only">{texts.password}</label>
          <div className="mt-3 flex gap-2">
            <input id="site-password" name="password" type="password" required autoComplete="current-password" dir="ltr" placeholder={texts.password}
              disabled={!action}
              className="block min-h-11 w-full min-w-0 rounded-xl border border-field bg-paper px-4 text-ink outline-none transition-shadow placeholder:text-muted focus:border-primary focus:ring-4 focus:ring-sky disabled:opacity-60 rtl:text-end" />
            <button type="submit" disabled={!action} className={button("primary", "min-h-11 shrink-0")}>{texts.enter}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
