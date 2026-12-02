import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { button } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { Status, type Tone } from "@/components/ui/status";
import { cn, must } from "@/lib/utils";
import { affectedBy, flagOn } from "./commands";
import { flagFeatures, limitFeatures, type Feature, type Template } from "./contract";
import { ConfirmAction } from "./form";
import { Head, may, Row, textLink, useFormat, type PageProps } from "./shell";
import { TemplateEditor } from "./template-editor";
import { TemplatePreview } from "./template-preview";

const tone: Record<Template["status"], Tone> = { published: "good", draft: "pending", archived: "off" };

export function TemplatesPage({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const allowed = may(actor, "template_save");
  return (
    <div className="@container">
      <Head group="templates" current="templates" state={state} aside={allowed ? <Link href="/owner/templates/new" className={button("primary", "w-full sm:w-auto")}><Plus aria-hidden className="size-5" />{t("templates.add")}</Link> : <p className="text-sm text-muted">{t("block.permission")}</p>} />
      <ul className="mt-4 grid gap-4 @xl:grid-cols-2">
        {state.platform.templates.map((x) => (
          <li key={x.id} className="flex min-w-0 flex-col rounded-2xl bg-paper p-5 sm:p-6">
            <TemplatePreview t={x} label={t("templates.previewOf", { name: x.name })} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold"><Link href={`/owner/templates/${x.id}`} className={cn("inline-block py-0.5", textLink)}><bdi>{x.name}</bdi></Link></h2>
              <Status tone={tone[x.status]}>{t(`templates.${x.status}`)}</Status>
            </div>
            <p className="mt-1 text-sm text-muted">{t("templates.version", { v: f.number(x.version) })}{x.history[0] && <>{t("common.comma")}{f.fullDay(x.history[0].at)}</>}</p>
            <p className="mt-2 mb-4">{x.sections.map((s) => t(`section.${s}`)).join(t("common.comma"))}</p>
            <div className="mt-auto flex flex-wrap gap-2"><TemplateActions x={x} allowed={allowed} /></div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TemplateActions({ x, allowed }: { x: Template; allowed: boolean }) {
  const t = useTranslations("platform");
  return (
    <>
      <Link href={`/owner/templates/${x.id}`} aria-label={`${t("common.edit")}: ${x.name}`} className={button("quiet", "px-4")}>{t("common.edit")}</Link>
      {x.status !== "published" && <ConfirmAction cmd="template_status" act="template_publish" hidden={{ id: x.id, status: "published" }} allowed={allowed} name={x.name} />}
      {x.status !== "archived" && <ConfirmAction cmd="template_status" act="template_archive" hidden={{ id: x.id, status: "archived" }} allowed={allowed} name={x.name} />}
    </>
  );
}

export function TemplatePage({ state, actor, template: x }: PageProps & { template?: Template }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const title = x ? t("templates.editTitle", { name: `⁨${x.name}⁩` }) : t("templates.add");
  return (
    <div className="@container">
      <Breadcrumbs label={t("nav.sections")} parent={{ href: "/owner/templates", text: t("nav.templates") }} current={x?.name ?? t("templates.add")} />
      <header className="mt-1 mb-5">
        <h1 className="text-3xl font-semibold">{title}</h1>
        {x && <p className="mt-2 flex flex-wrap items-center gap-3"><Status tone={tone[x.status]}>{t(`templates.${x.status}`)}</Status><span className="text-muted">{t("templates.version", { v: f.number(x.version) })}</span></p>}
      </header>
      <TemplateEditor template={x} allowed={may(actor, "template_save")} />
      {x && (
        <Panel id="history" title={t("templates.history")} className="mt-4">
          <ol>{x.history.map((h) => <li key={h.version} className="flex flex-wrap justify-between gap-x-5 border-t border-line/50 py-3 first:border-0 first:pt-0 last:pb-0"><span>{t("templates.version", { v: f.number(h.version) })}<span className="block text-sm text-muted">{t("common.by", { actor: `⁨${h.actor}⁩` })}</span></span><time dateTime={h.at} className="text-sm text-muted">{f.stamp(h.at)}</time></li>)}</ol>
        </Panel>
      )}
    </div>
  );
}

export function FeaturesPage({ state, actor, planId }: PageProps & { planId: string }) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const plan = must(state.plans.find((p) => p.id === planId) ?? state.plans[0], "plan");
  const isFlag = (x: Feature) => (flagFeatures as readonly string[]).includes(x);
  const show = (x: Feature) => {
    const v = Number(plan[x]);
    if (!v) return t("features.denied");
    if (isFlag(x)) return t("features.allowed");
    return t("features.upTo", { v: x === "storageMb" ? `⁦${f.number(v / 1024)} GB⁩` : f.number(v) });
  };
  return (
    <div className="@container">
      <Head group="templates" current="features" state={state} />
      <nav aria-label={t("features.plan")} className="mt-4 flex flex-wrap gap-2">
        {state.plans.map((p) => (
          <Link key={p.id} href={`/owner/features?plan=${p.id}`} scroll={false} aria-current={p.id === plan.id ? "true" : undefined} className={cn("inline-flex min-h-11 items-center rounded-xl border px-4 transition-colors", p.id === plan.id ? "border-primary bg-sky font-medium" : "border-field text-muted hover:bg-sky/50 hover:text-ink")}><bdi>{p.name}</bdi></Link>
        ))}
      </nav>
      <Panel id="features" title={t("features.title", { name: `⁨${plan.name}⁩` })} className="mt-4">
        {!may(actor, "feature_set") && <p className="mb-4 text-muted">{t("block.permission")}</p>}
        <ul>
          {[...flagFeatures, ...limitFeatures].map((x) => {
            const label = t(`feature.${x}`);
            const having = state.plans.filter((p) => Number(p[x]) > 0).map((p) => p.name).join(", ");
            return (
              <Row key={x} action={
                <ConfirmAction
                  cmd="feature_set"
                  act="feature_set"
                  hidden={{ plan: plan.id, feature: x }}
                  allowed={may(actor, "feature_set")}
                  label={t("common.edit")}
                  name={`${label}, ${plan.name}`}
                  fields={[{
                    name: "value", label: isFlag(x) ? t("common.status") : t("features.value"), value: String(Number(plan[x])),
                    type: isFlag(x) ? "select" : "number", options: [["1", t("features.allowed")], ["0", t("features.denied")]],
                    hint: `${x === "storageMb" ? `${t("features.storageUnit")} ` : ""}${t("features.valueHint", { v: f.number(affectedBy(state, plan.id, x, 0)) })}`,
                  }]}
                />
              }>
                <h3 className="font-medium">{label}</h3>
                <p>{show(x)}</p>
                <p className="text-sm text-muted">{t("features.plans", { v: having ? `⁨${having}⁩` : t("features.noPlans") })}</p>
              </Row>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}

export function FlagsPage({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  const live = state.overview.subscriptions.filter((s) => s.status !== "canceled");
  const planName = (id: string) => state.plans.find((p) => p.id === id)?.name ?? id;
  const sold = state.plans.filter((p) => p.status === "selling");
  return (
    <div className="@container">
      <Head group="templates" current="flags" state={state} />
      <Panel id="flags" title={t("nav.flags")} className="mt-4">
        {!may(actor, "flag_set") && <p className="mb-4 text-muted">{t("block.permission")}</p>}
        <ul>
          {state.platform.flags.map((x) => {
            const reach = live.filter((s) => flagOn(state, x, s.clinicId)).length;
            return (
              <Row key={x.id} action={
                <ConfirmAction
                  cmd="flag_set"
                  act="flag_set"
                  hidden={{ id: x.id }}
                  allowed={may(actor, "flag_set")}
                  name={t(`flags.${x.id}`)}
                  label={t("flags.change")}
                  fields={[
                    { name: "enabled", label: t("flags.enabled"), type: "switch", value: x.enabled ? "on" : "" },
                    { name: "percent", label: t("flags.percent"), type: "number", value: String(x.percent), hint: t("flags.percentHint") },
                    { name: "plans", label: t("flags.plans"), type: "checks", value: x.plans.join(","), options: sold.map((p) => [p.id, p.name]) },
                  ]}
                />
              }>
                <h3 className="flex flex-wrap items-center gap-3 font-medium">{t(`flags.${x.id}`)}<Status tone={x.enabled ? "good" : "off"}>{x.enabled ? `${f.number(x.percent)}%` : t("common.off")}</Status></h3>
                <p className="mt-1">{t("flags.reach", { v: f.number(reach), total: f.number(live.length) })}</p>
                <div aria-hidden className="mt-1.5 flex h-2.5 max-w-md overflow-hidden rounded-sm bg-sky"><span className="bg-chart" style={{ width: `${(reach / (live.length || 1)) * 100}%` }} /></div>
                <p className="mt-1.5 text-sm text-muted"><bdi>{x.plans.map(planName).join(", ")}</bdi></p>
                <p className="text-sm text-muted">{t("flags.updated", { at: f.stamp(x.updatedAt) })}</p>
              </Row>
            );
          })}
        </ul>
      </Panel>
    </div>
  );
}
