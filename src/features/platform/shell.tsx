import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { Actor, State } from "@/features/clinics/contract";
import { createFormat, type Format } from "@/features/overview/format";
import { LinkPending } from "@/features/owner-shell/link-pending";
import { cn } from "@/lib/utils";
import { permissionOf, settingTabs, type Cmd } from "./contract";

export const textLink = "underline-offset-4 hover:underline";
export type PageProps = { state: State; actor: Actor };

/** أقسام كل صفحة. القائمة هنا مصدر التنقل الوحيد. */
export const groups = {
  users: [["users", "/owner/users"], ["recovery", "/owner/users/recovery"], ["roles", "/owner/users/roles"]],
  templates: [["templates", "/owner/templates"], ["features", "/owner/features"], ["flags", "/owner/feature-flags"]],
  support: [["support", "/owner/support"], ["replies", "/owner/support/replies"]],
  security: [["log", "/owner/security"], ["alerts", "/owner/security/alerts"], ["access", "/owner/security/access"]],
  settings: settingTabs.map((t, i) => [t, i ? `/owner/settings/${t}` : "/owner/settings"] as const),
} as const;

export const useFormat = (state: State): Format => createFormat(useLocale(), state.overview.source.timeZone);
export const may = (actor: Actor, cmd: Cmd) => (actor.permissions as readonly string[]).includes(permissionOf[cmd]);

export function Head({ group, current, state, sub, aside }: { group: keyof typeof groups; current: string; state: State; sub?: string; aside?: ReactNode }) {
  const t = useTranslations("platform");
  const items: readonly (readonly [string, string])[] = groups[group];
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-2xl font-semibold [overflow-wrap:anywhere] sm:text-3xl">{t(`nav.${current}`)}</h1>
          <p className="mt-1 max-w-[65ch] text-muted">
            {state.overview.source.kind === "demo" && <strong className="me-2 rounded-md bg-warn px-2 py-0.5 font-medium text-warn-ink">{t("common.demo")}</strong>}
            {t(`sub.${sub ?? current}`)}
          </p>
        </div>
        {aside}
      </header>
      <nav aria-label={t("nav.sections")} className={cn("mt-5 gap-1 rounded-xl bg-paper p-1", items.length > 3 ? "grid grid-cols-2 sm:flex sm:flex-wrap" : "flex flex-wrap")}>
        {items.map(([id, href]) => (
          <Link
            key={id}
            href={href}
            aria-current={id === current ? "page" : undefined}
            className={cn("relative flex min-h-11 grow items-center min-w-0 justify-center rounded-lg px-2 text-center [overflow-wrap:anywhere] transition-colors sm:grow-0 sm:px-5", id === current ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink active:bg-sky")}
          >
            {t(`nav.${id}`)}
            <span className="absolute inset-x-0 bottom-2 flex"><LinkPending /></span>
          </Link>
        ))}
      </nav>
    </>
  );
}

/** سطر في قائمة: نص، ثم حالة، ثم إجراء. */
export function Row({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line/50 py-4 first:border-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-60">{children}</div>
      {action && <div className="flex flex-wrap gap-2">{action}</div>}
    </li>
  );
}
