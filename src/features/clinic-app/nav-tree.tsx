"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";
import { LinkPending } from "@/features/owner-shell/link-pending";
import { cn } from "@/lib/utils";
import type { Role } from "./contract";
import { groups, hrefOf, sectionOf, subHref, subsFor, type SectionId } from "./nav";

/** شجرة الأقسام الـ11 وفروعها، للقائمة الثابتة ولقائمة الهاتف معاً. */
export function NavTree({ role, collapsed = false, onNavigate, prefix }: { role: Role; collapsed?: boolean; onNavigate?: () => void; prefix: string }) {
  const t = useTranslations("app.nav");
  const subs = useTranslations("app.subs");
  const pathname = usePathname();
  const active = sectionOf(pathname);
  const [open, setOpen] = useState<SectionId[]>(active ? [active] : []);
  // دخول قسم يفتح فروعه ويطوي غيره، وما يفتحه المستخدم بيده يبقى حتى ينتقل.
  useEffect(() => {
    if (active) setOpen([active]);
  }, [active]);
  const toggle = (id: SectionId) => setOpen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <nav aria-label={t("label")}>
      {groups.map((g) => (
        <div key={g.id} className={cn(collapsed && "border-t border-line/50 py-1 first:border-0")}>
          <p id={`${prefix}-${g.id}`} className={cn("px-3.5 pt-3 pb-1 text-sm text-muted", collapsed && "sr-only")}>{t(g.id)}</p>
          <ul aria-labelledby={`${prefix}-${g.id}`}>
            {g.items.map((item) => {
              const { id, icon: Icon } = item;
              const on = id === active;
              const expanded = !collapsed && open.includes(id);
              const listId = `${prefix}-subs-${id}`;
              return (
                <li key={id}>
                  <div className={cn("relative flex rounded-full transition-colors", on ? "bg-primary font-medium text-on-primary" : "text-muted hover:bg-sky/50 hover:text-ink")}>
                    <Tooltip label={t(id)} enabled={collapsed}>
                      <Link href={hrefOf(id)} onClick={onNavigate} aria-current={pathname === hrefOf(id) ? "page" : undefined} className="relative flex h-11 min-w-0 flex-1 items-center gap-3 rounded-full ps-3.5 whitespace-nowrap focus-visible:-outline-offset-2">
                        <Icon aria-hidden className="size-5 shrink-0" strokeWidth={1.75} />
                        <span className={cn("truncate", collapsed && "sr-only")}>{t(id)}</span>
                        <LinkPending />
                      </Link>
                    </Tooltip>
                    {!collapsed && (
                      <button type="button" onClick={() => toggle(id)} aria-expanded={expanded} aria-controls={listId} aria-label={t("subsOf", { name: t(id) })} className="grid h-11 w-10 shrink-0 cursor-pointer place-items-center rounded-full focus-visible:-outline-offset-2">
                        <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-200 ease-calm", expanded && "rotate-180")} />
                      </button>
                    )}
                  </div>
                  <ul id={listId} hidden={!expanded} className="my-1 ms-6 border-s border-line ps-2">
                    {subsFor(item, role).map((sub) => {
                      const href = subHref(id, sub);
                      const here = pathname === href || (id === "appointments" && sub === "details" && !subsFor(item, role).some((x) => subHref(id, x) === pathname) && pathname.startsWith("/workspace/appointments/"));
                      return (
                        <li key={sub}>
                          <Link href={href} onClick={onNavigate} aria-current={here ? "page" : undefined} className={cn("flex min-h-10 items-center rounded-xl px-3 py-1 leading-tight transition-colors focus-visible:-outline-offset-2", here ? "bg-sky font-medium text-ink" : "text-muted hover:bg-sky/50 hover:text-ink active:bg-sky")}>
                            {subs(`${id}.${sub}` as "dashboard.today")}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
