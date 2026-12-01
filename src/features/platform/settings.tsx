import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { Status } from "@/components/ui/status";
import { locales } from "@/i18n/config";
import { noticeEvents, timeZones, type SettingTab } from "./contract";
import { ConfirmAction, PlatformForm } from "./form";
import { Head, may, Row, useFormat, type PageProps } from "./shell";

export function SettingsPage({ tab, ...props }: PageProps & { tab: SettingTab }) {
  const t = useTranslations("platform");
  const body: Record<SettingTab, ReactNode> = {
    notifications: <Notifications {...props} />,
    regional: <Regional {...props} />,
    maintenance: <Maintenance {...props} />,
    retention: <Retention {...props} />,
    backup: <Backup {...props} />,
    keys: <Keys {...props} />,
  };
  return (
    <div className="@container">
      <Head group="settings" current={tab} sub="settings" state={props.state} />
      <div className="mt-4 grid gap-4">
        <Panel id="setting" title={t(`nav.${tab}`)} className="max-w-4xl">{body[tab]}</Panel>
        {tab === "backup" && <Copies {...props} />}
      </div>
    </div>
  );
}

function useSave() {
  const t = useTranslations("platform.common");
  return { submit: t("save"), done: t("saved"), columns: true };
}

function Notifications({ state, actor }: PageProps) {
  const t = useTranslations("platform.settings");
  const v = state.platform.settings.notifications;
  return <PlatformForm {...useSave()} cmd="settings_notifications" allowed={may(actor, "settings_notifications")} fields={[
    { name: "senderName", label: t("senderName"), type: "text", value: v.senderName },
    { name: "replyTo", label: t("replyTo"), type: "email", value: v.replyTo },
    { name: "events", label: t("events"), type: "checks", value: v.events.join(","), options: noticeEvents.map((e) => [e, t(e)]), wide: true },
  ]} />;
}

function Regional({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const v = state.platform.settings.regional;
  const options = locales.map((l): [string, string] => [l, t(`locale.${l}`)]);
  return <PlatformForm {...useSave()} cmd="settings_regional" allowed={may(actor, "settings_regional")} fields={[
    { name: "locales", label: t("settings.locales"), type: "checks", value: v.locales.join(","), options, wide: true },
    { name: "defaultLocale", label: t("settings.defaultLocale"), type: "select", value: v.defaultLocale, options },
    { name: "timeZone", label: t("settings.timeZone"), type: "select", value: v.timeZone, hint: t("settings.timeZoneHint"), options: timeZones.map((z) => [z, z]) },
  ]} />;
}

function Maintenance({ state, actor }: PageProps) {
  const t = useTranslations("platform.settings");
  const v = state.platform.settings.maintenance;
  return <PlatformForm {...useSave()} reason cmd="settings_maintenance" allowed={may(actor, "settings_maintenance")} look={v.enabled ? "primary" : "danger"} fields={[
    { name: "enabled", label: t("enabled"), type: "switch", value: v.enabled ? "on" : "", hint: t("enabledHint"), wide: true },
    ...locales.map((l) => ({ name: l, label: t(`msg_${l}`), type: "textarea" as const, value: v[l], wide: l === "ar" })),
  ]} />;
}

function Retention({ state, actor }: PageProps) {
  const t = useTranslations("platform.settings");
  const v = state.platform.settings.retention;
  return (
    <>
      <p className="mb-5 max-w-[70ch] text-muted">{t("retentionNote")}</p>
      <PlatformForm {...useSave()} reason cmd="settings_retention" allowed={may(actor, "settings_retention")} look="danger" fields={[
        { name: "auditDays", label: t("auditDays"), type: "number", value: String(v.auditDays), hint: t("auditHint") },
        { name: "loginDays", label: t("loginDays"), type: "number", value: String(v.loginDays), hint: t("loginHint") },
        { name: "ticketDays", label: t("ticketDays"), type: "number", value: String(v.ticketDays), hint: t("ticketHint") },
      ]} />
    </>
  );
}

function Backup({ state, actor }: PageProps) {
  const t = useTranslations("platform.settings");
  const v = state.platform.settings.backup;
  return <PlatformForm {...useSave()} cmd="settings_backup" allowed={may(actor, "settings_backup")} fields={[
    { name: "frequency", label: t("frequency"), type: "select", value: v.frequency, options: [["daily", t("daily")], ["weekly", t("weekly")]] },
    { name: "hour", label: t("hour"), type: "number", value: String(v.hour) },
    { name: "keep", label: t("keep"), type: "number", value: String(v.keep) },
  ]} />;
}

function Copies({ state, actor }: PageProps) {
  const t = useTranslations("platform.settings");
  const f = useFormat(state);
  const c = useTranslations("platform.common");
  const { backups, restores } = state.platform;
  return (
    <Panel id="copies" title={t("copies")} className="max-w-4xl">
      <ul>
        {backups.map((b) => {
          const asked = restores.find((r) => r.backupId === b.id);
          return (
            <Row key={b.id} action={b.ok && !asked && <ConfirmAction cmd="backup_restore" act="backup_restore" hidden={{ id: b.id }} confirm={b.id} look="danger" allowed={may(actor, "backup_restore")} name={b.id} />}>
              <p className="flex flex-wrap items-center gap-3 font-medium"><bdi>{b.id}</bdi><Status tone={b.ok ? "good" : "bad"}>{t(b.ok ? "ok" : "bad")}</Status></p>
              <p className="text-sm text-muted"><time dateTime={b.at}>{f.stamp(b.at)}</time>{c("comma")}<bdi dir="ltr">{f.number(b.sizeMb / 1024)} GB</bdi></p>
              {asked && <p className="text-sm">{t("requested", { actor: `⁨${asked.actor}⁩`, at: f.stamp(asked.at) })}</p>}
            </Row>
          );
        })}
      </ul>
      <p className="mt-5 text-sm text-muted">{t("restoreNote")}</p>
    </Panel>
  );
}

function Keys({ state, actor }: PageProps) {
  const t = useTranslations("platform");
  const f = useFormat(state);
  return (
    <>
      <p className="mb-5 max-w-[70ch] text-muted">{t("settings.keysNote")}</p>
      {!may(actor, "key_toggle") && <p className="mb-4 text-muted">{t("block.permission")}</p>}
      <ul>
        {state.platform.keys.map((k) => (
          <Row key={k.id} action={
            <>
              {k.enabled && !k.rotationRequested && <ConfirmAction cmd="key_rotate" act="key_rotate" hidden={{ id: k.id }} allowed={may(actor, "key_rotate")} name={t(`settings.${k.id}`)} />}
              <ConfirmAction cmd="key_toggle" act={k.enabled ? "key_disable" : "key_enable"} hidden={{ id: k.id }} confirm={k.last4} look={k.enabled ? "danger" : "primary"} allowed={may(actor, "key_toggle")} name={t(`settings.${k.id}`)} />
            </>
          }>
            <h3 className="flex flex-wrap items-center gap-3 font-medium">{t(`settings.${k.id}`)}<Status tone={k.enabled ? "good" : "off"}>{t(k.enabled ? "common.on" : "common.off")}</Status></h3>
            <p className="mt-1">{t("settings.ends", { v: `⁦${k.last4}⁩` })}</p>
            <p className="text-sm text-muted">{t("settings.rotated", { at: f.fullDay(k.rotatedAt) })}{t("common.comma")}{t("settings.used", { at: f.stamp(k.usedAt) })}</p>
            {k.rotationRequested && <p className="text-sm">{t("settings.rotation", { at: f.stamp(k.rotationRequested) })}</p>}
          </Row>
        ))}
      </ul>
    </>
  );
}
