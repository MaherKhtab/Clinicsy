import { describe, expect, it } from "vitest";
import { permissions, profileSchema, type Actor } from "@/features/clinics/contract";
import { createDemoState } from "@/features/clinics/demo-state";
import { applyAction } from "@/features/clinics/rules";
import { affectedBy, bucket, contrast, entitlement, flagOn, membershipsOf, run, validImage } from "@/features/platform/commands";
import { clinicPermissions, clinicRoleHas, commandSchemas, permissionOf, platformPermissions, type Cmd } from "@/features/platform/contract";
import { demoData, emptyData } from "@/features/overview/demo-data";
import { appendAudit, brokenAt, type AuditEntry } from "@/lib/audit-chain";

const fresh = () => createDemoState(demoData);
const owner: Actor = { name: "Demo Owner", permissions: [...permissions, ...platformPermissions] as never };
const viewer: Actor = { name: "Viewer", permissions: [] };
const reason = "ط³ط¨ط¨ ظˆط§ط¶ط­ ظ„ظ„ط¥ط¬ط±ط§ط،";

/** ط¥ط¯ط®ط§ظ„ طµط§ظ„ط­ ظ„ظƒظ„ ط£ظ…ط±طŒ ظٹظ†ط¬ط­ ط¹ظ„ظ‰ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط£ظˆظ„ظ‰. */
const valid: Record<Cmd, Record<string, string>> = {
  session_revoke: { id: "se-a1-2", reason },
  sessions_revoke_all: { id: "a1", reason },
  person_lock: { id: "a3", reason, confirm: "peter@clinicsy.example" },
  person_unlock: { id: "u65", reason },
  recovery_cancel: { id: "r1", reason },
  template_save: { name: "Neu", primary: "#0077b6", background: "#FFFFFF", ink: "#1D3557", sections: "hero,contact" },
  template_status: { id: "t-hafen", status: "published", reason },
  feature_set: { plan: "starter", feature: "domains", value: "1", reason },
  flag_set: { id: "waitlist", enabled: "on", percent: "10", plans: "multi_location", reason },
  ticket_update: { id: "t1", priority: "urgent", status: "open", assignee: "a2" },
  ticket_reply: { id: "t1", body: "Wir prأ¼fen das." },
  reply_save: { name: "Neu", locale: "de", body: "Guten Tag" },
  reply_archive: { id: "q1", reason },
  alert_ack: { id: "a1", reason },
  settings_notifications: { senderName: "Clinicsy", replyTo: "a@b.example", events: "ticket_new" },
  settings_regional: { defaultLocale: "ar", locales: "ar,de", timeZone: "UTC" },
  settings_maintenance: { enabled: "on", ar: "طµظٹط§ظ†ط©", en: "Maintenance", de: "Wartung", reason },
  settings_retention: { auditDays: "365", loginDays: "30", ticketDays: "90", reason },
  settings_backup: { frequency: "weekly", hour: "0", keep: "7" },
  key_toggle: { id: "email", reason, confirm: "c07a" },
  key_rotate: { id: "email", reason },
  backup_restore: { id: "BK-204", reason, confirm: "BK-204" },
};
const cmds = Object.keys(commandSchemas) as Cmd[];
const go = (state: ReturnType<typeof fresh>, cmd: Cmd, input: Record<string, string>, actor = owner) => run(state, actor, cmd, commandSchemas[cmd].parse(input) as never);

describe("every command", () => {
  it.each(cmds)("%s works with permission and writes exactly one audit line", (cmd) => {
    const s = fresh();
    const before = s.audit.length;
    expect(go(s, cmd, valid[cmd])).toMatchObject({ ok: true });
    expect(s.audit.length).toBe(before + 1);
    expect(s.audit.at(-1)).toMatchObject({ kind: cmd, actor: "Demo Owner", reason: "reason" in valid[cmd] ? reason : null });
    expect(brokenAt(s.audit)).toBeNull();
  });
  it.each(cmds)("%s changes nothing without permission", (cmd) => {
    const s = fresh();
    const before = JSON.stringify(s);
    expect(go(s, cmd, valid[cmd], viewer)).toEqual({ ok: false, block: "permission" });
    expect(JSON.stringify(s)).toBe(before);
  });
  it.each(cmds)("%s changes nothing with only the other permissions", (cmd) => {
    const s = fresh();
    const before = JSON.stringify(s);
    const others = { name: "x", permissions: platformPermissions.filter((p) => p !== permissionOf[cmd]) as never };
    expect(go(s, cmd, valid[cmd], others)).toEqual({ ok: false, block: "permission" });
    expect(JSON.stringify(s)).toBe(before);
  });
  it.each(cmds.filter((c) => "id" in valid[c]))("%s on an unknown record is refused without a trace", (cmd) => {
    const s = fresh();
    const before = JSON.stringify(s);
    expect(go(s, cmd, { ...valid[cmd], id: "nope" })).toMatchObject({ ok: false });
    expect(JSON.stringify(s)).toBe(before);
  });
  it.each(cmds.filter((c) => "reason" in valid[c]))("%s refuses a missing reason", (cmd) => {
    expect(commandSchemas[cmd].safeParse({ ...valid[cmd], reason: "ظ‚طµظٹط±" }).success).toBe(false);
  });
});

describe("audit log", () => {
  it("lines are frozen", () => {
    const s = fresh();
    expect(() => { (s.audit[0] as { reason: string }).reason = "x"; }).toThrow();
  });
  it("editing, removing or reordering a line is detected", () => {
    const s = fresh();
    go(s, "alert_ack", valid.alert_ack);
    const [a, b, c] = s.audit as [AuditEntry, AuditEntry, AuditEntry];
    expect(brokenAt([a, { ...b, reason: "ظ…ط²ظˆظ‘ط±" }, c])).toBe(2);
    expect(brokenAt([a, c])).toBe(2);
    expect(brokenAt([b, a, c])).toBe(1);
  });
  it("clinic actions join the same chain and survive deletion", () => {
    const s = fresh();
    for (const k of ["cancel_subscription", "close", "delete_data"] as const) applyAction(s, "c1", k, reason, owner);
    expect(s.audit.filter((e) => e.clinicId === "c1")).toHaveLength(3);
    expect(brokenAt(s.audit)).toBeNull();
  });
  it("empty log is intact", () => {
    const log: never[] = [];
    expect(brokenAt(log)).toBeNull();
    appendAudit(log, { clinicId: null, kind: "x", actor: "y", reason: null, at: "z" });
    expect(brokenAt(log)).toBeNull();
  });
});

describe("identity and membership", () => {
  it("a person has no role of their own", () => {
    for (const p of fresh().platform.persons) expect(Object.keys(p)).not.toContain("role");
  });
  it("the same person works in several clinics, with one email", () => {
    const s = fresh();
    expect(membershipsOf(s, "u0").map((m) => m.clinicId)).toEqual(["c1", "c2"]);
    const emails = new Map<string, Set<string>>();
    for (const p of Object.values(s.profiles)) for (const m of p.staff) emails.set(m.personId, (emails.get(m.personId) ?? new Set()).add(m.email));
    for (const set of emails.values()) expect(set.size).toBe(1);
  });
  it("every membership points to a person, names and emails are unique", () => {
    const { profiles, platform } = fresh();
    const ids = new Set(platform.persons.map((p) => p.id));
    for (const p of Object.values(profiles)) for (const m of p.staff) expect(ids.has(m.personId)).toBe(true);
    expect(new Set(platform.persons.map((p) => p.email)).size).toBe(platform.persons.length);
    for (const p of Object.values(profiles)) expect(() => profileSchema.parse(p)).not.toThrow();
  });
  it("deleting a clinic removes memberships, not people", () => {
    const s = fresh();
    const people = s.platform.persons.length;
    for (const k of ["cancel_subscription", "close", "delete_data"] as const) applyAction(s, "c1", k, reason, owner);
    expect(membershipsOf(s, "u0").map((m) => m.clinicId)).toEqual(["c2"]);
    expect(s.platform.persons).toHaveLength(people);
  });
  it("locking ends all sessions; the owner and the current session are protected", () => {
    const s = fresh();
    const target = s.platform.persons.find((p) => p.id.startsWith("u") && s.platform.sessions.some((x) => x.personId === p.id))!;
    go(s, "person_lock", { id: target.id, reason, confirm: target.email });
    expect(s.platform.sessions.some((x) => x.personId === target.id)).toBe(false);
    expect(go(s, "person_lock", { id: "a1", reason, confirm: "owner@clinicsy.example" })).toEqual({ ok: false, block: "protected" });
    expect(go(s, "session_revoke", { id: "se-a1-1", reason })).toEqual({ ok: false, block: "protected" });
    expect(go(s, "person_lock", { id: "a2", reason, confirm: "wrong@x.example" })).toEqual({ ok: false, errors: { confirm: "confirm" } });
  });
  it("an expired recovery request cannot be cancelled", () => expect(go(fresh(), "recovery_cancel", { id: "r3", reason })).toEqual({ ok: false, block: "expired" }));
  it("clinic roles match the project's grants", () => {
    const count = (r: "owner" | "admin" | "receptionist" | "doctor") => clinicPermissions.filter((p) => clinicRoleHas(r, p)).length;
    expect([count("owner"), count("admin"), count("receptionist"), count("doctor")]).toEqual([15, 14, 6, 3]);
  });
});

describe("templates", () => {
  it("unreadable colours cannot be published, nor slipped into a published one", () => {
    const s = fresh();
    go(s, "template_save", { ...valid.template_save, ink: "#CCCCCC" });
    expect(go(s, "template_status", { id: "t-5", status: "published", reason })).toEqual({ ok: false, block: "contrast" });
    expect(go(s, "template_save", { ...valid.template_save, id: "t-klar", name: "Klar", ink: "#CCCCCC" })).toEqual({ ok: false, block: "contrast" });
    expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21);
  });
  it("each save is a new version and keeps the image", () => {
    const s = fresh();
    const png = "data:image/png;base64," + Buffer.from("\x89PNG\r\n\x1a\n0000", "latin1").toString("base64");
    go(s, "template_save", { ...valid.template_save, id: "t-klar", name: "Klar", image: png });
    go(s, "template_save", { ...valid.template_save, id: "t-klar", name: "Klar" });
    const t = s.platform.templates[0]!;
    expect([t.version, t.history.length, t.history[0]!.version]).toEqual([5, 5, 5]);
    expect(t.image).toBe(png);
  });
  it("rejects duplicate names, sections and fake images", () => {
    expect(go(fresh(), "template_save", { ...valid.template_save, name: "klar" })).toEqual({ ok: false, errors: { name: "taken" } });
    expect(commandSchemas.template_save.safeParse({ ...valid.template_save, sections: "hero,hero" }).success).toBe(false);
    expect(commandSchemas.template_save.safeParse({ ...valid.template_save, sections: "" }).success).toBe(false);
    const b64 = (s: string) => Buffer.from(s, "latin1").toString("base64");
    expect(validImage(`data:image/svg+xml;base64,${b64("<svg onload=alert(1)>")}`)).toBe(false);
    expect(validImage(`data:image/png;base64,${b64("<script>")}`)).toBe(false);
    expect(validImage("javascript:alert(1)")).toBe(false);
    expect(validImage(`data:image/png;base64,${b64("\x89PNG\r\n\x1a\n" + "0".repeat(500_000))}`)).toBe(false);
  });
});

describe("features and flags", () => {
  it("the plan limit is enforced by the rule, not by a hidden button", () => {
    const s = fresh();
    expect([entitlement(s, "c2", "domains"), entitlement(s, "c1", "domains"), entitlement(s, "c5", "domains")]).toEqual([0, 1, 0]);
    expect(affectedBy(s, "professional", "domains", 0)).toBeGreaterThan(0);
    const version = s.plans[1]!.versions[0].version;
    go(s, "feature_set", { plan: "professional", feature: "domains", value: "0", reason });
    expect(entitlement(s, "c1", "domains")).toBe(0);
    expect(s.plans[1]!.versions[0].version).toBe(version + 1);
  });
  it("switches accept only on and off", () => expect(go(fresh(), "feature_set", { plan: "starter", feature: "booking", value: "5", reason })).toMatchObject({ ok: false }));
  it("raising a rollout only adds clinics", () => {
    const s = fresh();
    const at = (percent: number) => s.overview.clinics.filter((c) => flagOn(s, { id: "x", enabled: true, percent, plans: ["starter", "professional", "multi_location"] }, c.id)).map((c) => c.id);
    for (const [a, b] of [[0, 25], [25, 60], [60, 100]] as const) expect(at(b)).toEqual(expect.arrayContaining(at(a)));
    expect(at(0)).toEqual([]);
    expect(at(100)).toHaveLength(24);
    for (let i = 0; i < 200; i++) expect(bucket("x", `c${i}`)).toBeLessThan(100);
  });
  it("off, cancelled and other plans never get it", () => {
    const s = fresh();
    const all = { id: "x", enabled: true, percent: 100, plans: ["starter"] };
    expect(flagOn(s, { ...all, enabled: false }, "c2")).toBe(false);
    expect(flagOn(s, all, "c5")).toBe(false);
    expect(flagOn(s, all, "c1")).toBe(false);
  });
});

describe("support and settings", () => {
  it("auditors and locked people cannot be assigned", () => {
    const s = fresh();
    expect(go(s, "ticket_update", { ...valid.ticket_update, assignee: "a3" })).toEqual({ ok: false, block: "assignee" });
    go(s, "person_lock", { id: "a2", reason, confirm: "amal@clinicsy.example" });
    expect(go(s, "ticket_update", valid.ticket_update)).toEqual({ ok: false, block: "assignee" });
  });
  it("a reply waits for the clinic", () => {
    const s = fresh();
    go(s, "ticket_reply", valid.ticket_reply);
    expect(s.tickets[0]!.status).toBe("waiting");
    expect(s.platform.messages.t1).toHaveLength(2);
  });
  it("the audit log cannot be kept for less than a year", () => expect(commandSchemas.settings_retention.safeParse({ ...valid.settings_retention, auditDays: "364" }).success).toBe(false));
  it("the default language must be enabled", () => expect(commandSchemas.settings_regional.safeParse({ ...valid.settings_regional, defaultLocale: "en" }).success).toBe(false));
  it("no key value exists anywhere in the state", () => {
    for (const k of fresh().platform.keys) expect(Object.keys(k).sort()).toEqual(["enabled", "id", "last4", "rotatedAt", "rotationRequested", "usedAt"]);
  });
  it("a failed backup cannot be restored", () => expect(go(fresh(), "backup_restore", { id: "BK-202", reason, confirm: "BK-202" })).toEqual({ ok: false, block: "badBackup" }));
  it("works with no clinics", () => {
    const s = createDemoState(emptyData);
    expect(s.platform.persons.map((p) => p.id)).toEqual(["a1", "a2", "a3"]);
    expect(s.platform.recoveries).toEqual([]);
  });
});
