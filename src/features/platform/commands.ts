import type { Actor, State } from "@/features/clinics/contract";
import { appendAudit } from "@/lib/audit-chain";
import { flagFeatures, permissionOf, type Cmd, type Feature, type Flag, type Input } from "./contract";

export type Block = "permission" | "notFound" | "already" | "protected" | "expired" | "contrast" | "image" | "keyOff" | "badBackup" | "assignee" | "unchanged";
type Failure = { block: Block } | { errors: Record<string, string> };
export type Outcome = { ok: true; id?: string } | ({ ok: false } & Failure);

const channel = (hex: string, i: number) => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
export function contrast(a: string, b: string) {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** يقبل صورة حقيقية صغيرة: النوع من أول بايتاتها وليس من اسمها. SVG مرفوض لأنه قد يحمل سكربت. */
export function validImage(dataUrl: string) {
  const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) return false;
  const bytes = Buffer.from(m[2] ?? "", "base64");
  if (bytes.length > 400 * 1024) return false;
  const head = bytes.toString("latin1", 0, 12);
  return m[1] === "png" ? head.startsWith("\x89PNG\r\n\x1a\n") : m[1] === "jpeg" ? head.startsWith("\xff\xd8\xff") : head.startsWith("RIFF") && head.endsWith("WEBP");
}

/** العضويات مشتقة من العيادات، فلا نسخة ثانية منها تتعارض معها. */
export function membershipsOf(state: State, personId: string) {
  return state.overview.clinics.flatMap((c) =>
    (state.profiles[c.id]?.staff ?? []).filter((s) => s.personId === personId).map((s) => ({ clinicId: c.id, clinicName: c.name, role: s.role, status: s.status })),
  );
}

/** قيد الخطة في السيرفر: الحد الأقصى المسموح، وصفر يعني ممنوع. إخفاء الزر وحده ليس قيداً. */
export function entitlement(state: State, clinicId: string, feature: Feature): number {
  const sub = state.overview.subscriptions.find((s) => s.clinicId === clinicId);
  const plan = sub && sub.status !== "canceled" && state.plans.find((p) => p.id === sub.planId);
  return plan ? Number(plan[feature]) : 0;
}

/** كم عيادة تستخدم حالياً أكثر مما سيسمح به التغيير. */
export function affectedBy(state: State, planId: string, feature: Feature, value: number) {
  return state.overview.subscriptions.filter((s) => {
    const p = state.profiles[s.clinicId];
    if (s.planId !== planId || s.status === "canceled" || !p) return false;
    const used: Record<Feature, number> = {
      staff: p.staff.length, doctors: p.usage.doctors, branches: p.usage.branches, storageMb: p.usage.storageMb, domains: p.domain ? 1 : 0, languages: 1,
      booking: p.site === "published" ? 1 : 0, reminders: 1, customRoles: 0,
    };
    return used[feature] > value;
  }).length;
}

/** نسبة الإطلاق ثابتة لكل عيادة: رفعها يضيف عيادات ولا يبدّل من حصل عليها. */
export function bucket(flagId: string, clinicId: string) {
  let h = 2166136261;
  for (const ch of `${flagId}:${clinicId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) % 100;
}
export function flagOn(state: State, flag: Pick<Flag, "id" | "enabled" | "percent" | "plans">, clinicId: string) {
  const sub = state.overview.subscriptions.find((s) => s.clinicId === clinicId);
  return Boolean(flag.enabled && sub && sub.status !== "canceled" && flag.plans.includes(sub.planId) && bucket(flag.id, clinicId) < flag.percent);
}

type Ctx = { state: State; at: string; actor: Actor };
/** الأمر يعيد وصف الهدف للسجل، أو سبب الرفض. لا يغيّر شيئاً قبل أن تنجح كل فحوصه. */
type Result = { target: string; id?: string } | Failure;
const block = (b: Block): Failure => ({ block: b });
const wrongCode: Failure = { errors: { confirm: "confirm" } };

const handlers: { [C in Cmd]: (c: Ctx, input: Input<C>) => Result } = {
  session_revoke({ state: { platform: p } }, { id }) {
    const s = p.sessions.find((x) => x.id === id);
    if (!s) return block("notFound");
    if (s.current) return block("protected");
    p.sessions = p.sessions.filter((x) => x.id !== id);
    return { target: `${s.personId}, ${s.device}` };
  },
  sessions_revoke_all({ state: { platform: p } }, { id }) {
    const own = p.sessions.filter((s) => s.personId === id && !s.current);
    if (!p.persons.some((x) => x.id === id)) return block("notFound");
    if (!own.length) return block("already");
    p.sessions = p.sessions.filter((s) => !own.includes(s));
    return { target: `${id}, ${own.length}` };
  },
  person_lock({ state: { platform: p } }, { id, confirm }) {
    const x = p.persons.find((y) => y.id === id);
    if (!x) return block("notFound");
    if (p.roles.some((r) => r.personId === id && r.role === "owner")) return block("protected");
    if (x.locked) return block("already");
    if (confirm.toLowerCase() !== x.email) return wrongCode;
    x.locked = true;
    p.sessions = p.sessions.filter((s) => s.personId !== id);
    return { target: id };
  },
  person_unlock({ state: { platform: p } }, { id }) {
    const x = p.persons.find((y) => y.id === id);
    if (!x) return block("notFound");
    if (!x.locked) return block("already");
    x.locked = false;
    return { target: id };
  },
  recovery_cancel({ state: { platform: p }, at }, { id }) {
    const r = p.recoveries.find((x) => x.id === id);
    if (!r) return block("notFound");
    if (r.status !== "pending") return block("already");
    if (r.expiresAt <= at) return block("expired");
    r.status = "cancelled";
    return { target: r.personId };
  },
  template_save({ state: { platform: p }, at, actor }, { id, ...v }) {
    const existing = id ? p.templates.find((t) => t.id === id) : undefined;
    if (id && !existing) return block("notFound");
    if (p.templates.some((t) => t.id !== id && t.name.toLowerCase() === v.name.toLowerCase())) return { errors: { name: "taken" } };
    const image = v.image ?? existing?.image ?? null;
    if (v.image && !validImage(v.image)) return block("image");
    if (existing?.status === "published" && contrast(v.ink, v.background) < 4.5) return block("contrast");
    if (existing) {
      const version = existing.version + 1;
      Object.assign(existing, v, { image, version });
      existing.history.unshift({ version, at, actor: actor.name });
      return { target: `${existing.name}, v${version}`, id: existing.id };
    }
    const fresh = `t-${p.templates.length + 1}`;
    p.templates.push({ ...v, image, id: fresh, status: "draft", version: 1, history: [{ version: 1, at, actor: actor.name }] });
    return { target: `${v.name}, v1`, id: fresh };
  },
  template_status({ state: { platform: p } }, { id, status }) {
    const t = p.templates.find((x) => x.id === id);
    if (!t) return block("notFound");
    if (t.status === status) return block("already");
    if (status === "published" && contrast(t.ink, t.background) < 4.5) return block("contrast");
    t.status = status;
    return { target: `${t.name}, ${status}` };
  },
  feature_set({ state, at }, { plan, feature, value }) {
    const p = state.plans.find((x) => x.id === plan);
    if (!p) return block("notFound");
    const flag = (flagFeatures as readonly string[]).includes(feature);
    if (flag && value > 1) return { errors: { value: "number" } };
    if (Number(p[feature]) === value) return block("unchanged");
    Object.assign(p, { [feature]: flag ? value === 1 : value });
    p.versions.unshift({ version: p.versions[0].version + 1, at, change: "limits" });
    return { target: `${p.name}, ${feature}: ${value}` };
  },
  flag_set({ state: { platform: p }, at }, { id, reason: _reason, ...v }) {
    const f = p.flags.find((x) => x.id === id);
    if (!f) return block("notFound");
    Object.assign(f, v, { updatedAt: at });
    return { target: `${id}, ${v.enabled ? `${v.percent}%` : "off"}` };
  },
  ticket_update({ state }, { id, priority, status, assignee }) {
    const t = state.tickets.find((x) => x.id === id);
    if (!t) return block("notFound");
    const { assignees, roles, persons } = state.platform;
    const allowed = roles.some((r) => r.personId === assignee && r.role !== "auditor") && !persons.find((x) => x.id === assignee)?.locked;
    if (assignee && !allowed) return block("assignee");
    if (t.priority === priority && t.status === status && (assignees[id] ?? "") === assignee) return block("unchanged");
    Object.assign(t, { priority, status });
    if (assignee) assignees[id] = assignee;
    else delete assignees[id];
    return { target: `${id}, ${priority}, ${status}` };
  },
  ticket_reply({ state, at, actor }, { id, body }) {
    const t = state.tickets.find((x) => x.id === id);
    if (!t) return block("notFound");
    const list = (state.platform.messages[id] ??= []);
    list.push({ id: `${id}-m${list.length + 1}`, from: "team", author: actor.name, body, at });
    t.status = "waiting";
    return { target: id };
  },
  reply_save({ state: { platform: p } }, { id, ...v }) {
    const existing = id ? p.replies.find((r) => r.id === id && !r.archived) : undefined;
    if (id && !existing) return block("notFound");
    if (existing) Object.assign(existing, v);
    else p.replies.push({ ...v, id: `q${p.replies.length + 1}`, archived: false });
    return { target: v.name };
  },
  reply_archive({ state: { platform: p } }, { id }) {
    const r = p.replies.find((x) => x.id === id);
    if (!r) return block("notFound");
    if (r.archived) return block("already");
    r.archived = true;
    return { target: r.name };
  },
  alert_ack({ state, at, actor }, { id }) {
    if (!state.overview.alerts.some((a) => a.id === id)) return block("notFound");
    if (state.platform.acks[id]) return block("already");
    state.platform.acks[id] = { actor: actor.name, at };
    return { target: id };
  },
  settings_notifications: ({ state }, v) => save(state, "notifications", v),
  settings_regional({ state }, v) {
    state.overview.source.timeZone = v.timeZone;
    return save(state, "regional", v);
  },
  settings_maintenance: ({ state }, { reason: _reason, ...v }) => save(state, "maintenance", v),
  settings_retention: ({ state }, { reason: _reason, ...v }) => save(state, "retention", v),
  settings_backup: ({ state }, v) => save(state, "backup", v),
  key_toggle({ state: { platform: p } }, { id, confirm }) {
    const k = p.keys.find((x) => x.id === id);
    if (!k) return block("notFound");
    if (confirm !== k.last4) return wrongCode;
    k.enabled = !k.enabled;
    return { target: `${id}, ${k.enabled ? "on" : "off"}` };
  },
  key_rotate({ state: { platform: p }, at }, { id }) {
    const k = p.keys.find((x) => x.id === id);
    if (!k) return block("notFound");
    if (!k.enabled) return block("keyOff");
    if (k.rotationRequested) return block("already");
    k.rotationRequested = at;
    return { target: id };
  },
  backup_restore({ state: { platform: p }, at, actor }, { id, confirm }) {
    const b = p.backups.find((x) => x.id === id);
    if (!b) return block("notFound");
    if (!b.ok) return block("badBackup");
    if (p.restores.some((r) => r.backupId === id)) return block("already");
    if (confirm !== id) return wrongCode;
    p.restores.push({ backupId: id, actor: actor.name, at });
    return { target: id };
  },
};

function save<K extends keyof State["platform"]["settings"]>(state: State, tab: K, value: State["platform"]["settings"][K]): Result {
  state.platform.settings[tab] = value;
  return { target: tab };
}

/** نقطة التنفيذ الوحيدة: الصلاحية أولاً، ثم القاعدة، ثم سطر في السجل. لا تغيير بلا سطر. */
export function run<C extends Cmd>(state: State, actor: Actor, cmd: C, input: Input<C>, now = new Date()): Outcome {
  if (!(actor.permissions as readonly string[]).includes(permissionOf[cmd])) return { ok: false, block: "permission" };
  const at = new Date(Math.max(now.getTime(), Date.parse(state.overview.source.asOf) + 1000)).toISOString();
  const result = handlers[cmd]({ state, at, actor }, input);
  if (!("target" in result)) return { ok: false, ...result };
  state.overview.source.asOf = at;
  appendAudit(state.audit, { clinicId: null, kind: cmd, target: result.target, actor: actor.name, reason: "reason" in input ? String(input.reason) : null, at });
  return { ok: true, id: result.id };
}
