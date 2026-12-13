import { getTranslations } from "next-intl/server";
import { NoPermission } from "@/components/ui";
import { Empty } from "@/components/ui/panel";
import { cn } from "@/lib/utils";
import { pageContext } from "@/app/app/[clinic]/_page";
import { can } from "@/modules/rbac/policy";
import { listBranches } from "@/modules/branches/service";
import { branchLinks } from "@/features/clinic-manage/section-links";
import { MgHeader, Pill, shell } from "@/features/clinic-manage/ui";

/** Every branch's address, phone and time zone in one table; each row opens the branch to edit (real backend). */
export default async function BranchContactPage({ params }: { params: Promise<{ clinic: string }> }) {
  const [{ ctx, t, base }, tm] = await Promise.all([pageContext(params), getTranslations("mg")]);
  if (!can(ctx, "branches.manage")) return <NoPermission text={t("state.noPermission")} />;
  const branches = await listBranches(ctx);
  const missing = <span className="text-muted">{tm("br.contact.missing")}</span>;
  const cell = "min-w-0 @min-[48rem]:table-cell @min-[48rem]:border-t @min-[48rem]:border-line/50 @min-[48rem]:py-3 @min-[48rem]:pe-4 @min-[48rem]:align-middle";
  const tag = "text-sm text-muted @min-[48rem]:hidden";
  return (
    <div className="@container text-ink" data-testid="mg-branch-contact">
      <MgHeader title={tm("br.contact.title")} lead={tm("br.contact.lead")} links={branchLinks(base, tm, "contact")} />
      <section aria-label={tm("br.contact.title")} className={cn(shell, "mt-6")}>
        {branches.length === 0 ? <Empty>{tm("br.empty")}</Empty> : (
          <table className="block w-full @min-[48rem]:table">
            <thead className="sr-only @min-[48rem]:not-sr-only @min-[48rem]:table-header-group">
              <tr>{(["branch", "address", "phone", "zone"] as const).map((c) => <th key={c} scope="col" className="pe-4 pb-2 text-start text-sm font-normal text-muted">{tm(`br.contact.${c}`)}</th>)}</tr>
            </thead>
            <tbody className="block @min-[48rem]:table-row-group">
              {branches.map((b) => (
                <tr key={b.id} className="relative grid gap-1 border-t border-line/50 py-4 first:border-0 hover:bg-sky/25 @min-[48rem]:table-row @min-[48rem]:border-0">
                  <th scope="row" className={cn(cell, "text-start font-normal")}>
                    <a href={`${base}/branches/${b.id}#details`} className="font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"><bdi>{b.name}</bdi></a>
                    {!b.isActive && <span className="ms-2"><Pill tone="muted">{tm("c.inactive")}</Pill></span>}
                  </th>
                  <td className={cell}><span className={tag}>{tm("br.contact.address")}: </span>{b.address || b.city ? <bdi>{[b.address, b.city].filter(Boolean).join(" · ")}</bdi> : missing}</td>
                  <td className={cell}><span className={tag}>{tm("br.contact.phone")}: </span>{b.phone ? <bdi dir="ltr" className="tabular-nums">{b.phone}</bdi> : missing}</td>
                  <td className={cn(cell, "text-sm")}><span className={tag}>{tm("br.contact.zone")}: </span><bdi dir="ltr">{b.timezone}</bdi></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
