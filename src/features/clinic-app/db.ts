import { mkdirSync } from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { expireHolds } from "./booking";
import { workspaceSchema, type Appointment, type Workspace } from "./contract";
import { createDemoWorkspace } from "./demo";

/**
 * قاعدة بيانات SQLite المدمجة في Node. البيانات التجريبية هي الأساس، وكل ما يتغير يُكتب هنا.
 * كل كتابة داخل transaction واحدة: الحالة وسجل الحدث معاً، أو لا شيء. عند الربط يُستبدل هذا الملف فقط.
 */
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS appointments (
    clinic TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL CHECK (version > 0),
    status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled', 'no_show')),
    data TEXT NOT NULL CHECK (json_valid(data)), PRIMARY KEY (clinic, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS appointment_log (
    clinic TEXT NOT NULL, id TEXT NOT NULL, appointment TEXT NOT NULL, kind TEXT NOT NULL, at TEXT NOT NULL,
    data TEXT NOT NULL CHECK (json_valid(data)), PRIMARY KEY (clinic, id)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS records (clinic TEXT NOT NULL, kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL CHECK (json_valid(data)), PRIMARY KEY (clinic, kind, id)) STRICT;
  CREATE TRIGGER IF NOT EXISTS log_no_update BEFORE UPDATE ON appointment_log BEGIN SELECT RAISE(ABORT, 'log is append-only'); END;
  CREATE TRIGGER IF NOT EXISTS log_no_delete BEFORE DELETE ON appointment_log BEGIN SELECT RAISE(ABORT, 'log is append-only'); END;
`;
/** يتغير عند تغيير البيانات التجريبية، حتى لا تُركَّب تعديلات قديمة على أساس مختلف. */
const FILE = "clinic-v1.sqlite";

export type Db = DatabaseSync;
export function openDb(location: string): Db {
  // getBuiltinModule بدل import، لأن webpack لا يعرف node:sqlite.
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite");
  if (location !== ":memory:") mkdirSync(path.dirname(location), { recursive: true });
  const db = new DatabaseSync(location);
  db.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; ${SCHEMA}`);
  return db;
}
const shared = globalThis as typeof globalThis & { clinicsyDb?: Db; clinicsyBase?: Map<string, Workspace> };
const defaultDb = () => (shared.clinicsyDb ??= openDb(process.env.CLINIC_DB || path.join(process.cwd(), ".data", FILE)));

const base = (clinic: string): Workspace => {
  const all = (shared.clinicsyBase ??= new Map<string, Workspace>());
  if (!all.has(clinic)) all.set(clinic, workspaceSchema.parse(createDemoWorkspace(clinic)));
  return all.get(clinic)!;
};
const lists = ["events", "messages", "exports"] as const;

function read(db: Db, clinic: string): Workspace {
  const w = structuredClone(base(clinic));
  const rows = (sql: string, ...args: string[]) => db.prepare(sql).all(clinic, ...args) as { id: string; data: string }[];
  const place = new Map(w.appointments.map((a, i) => [a.id, i]));
  for (const r of rows("SELECT id, data FROM appointments WHERE clinic = ? ORDER BY rowid")) {
    const a = JSON.parse(r.data) as Appointment;
    const i = place.get(r.id);
    if (i === undefined) w.appointments.push(a);
    else w.appointments[i] = a;
  }
  for (const r of rows("SELECT id, data FROM appointment_log WHERE clinic = ? ORDER BY rowid")) w.log.push(JSON.parse(r.data));
  for (const kind of lists) for (const r of rows("SELECT id, data FROM records WHERE clinic = ? AND kind = ? ORDER BY rowid", kind)) (w[kind] as unknown[]).push(JSON.parse(r.data));
  for (const r of rows("SELECT id, data FROM records WHERE clinic = ? AND kind = 'patients'")) w.patients[r.id] = JSON.parse(r.data);
  for (const r of rows("SELECT id, data FROM records WHERE clinic = ? AND kind = 'requests'")) w.requests[r.id] = JSON.parse(r.data);
  return w;
}

/** يقفل للكتابة، يقرأ، ينفذ القواعد، ثم يكتب الفرق. أي خطأ يلغي كل شيء. */
export function transact<T>(clinic: string, work: (w: Workspace) => T, db: Db = defaultDb()): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const w = read(db, clinic);
    const versions = new Map(w.appointments.map((a) => [a.id, a.version]));
    const sizes = { log: w.log.length, events: w.events.length, messages: w.messages.length, exports: w.exports.length };
    const known = { patients: new Set(Object.keys(w.patients)), requests: new Set(Object.keys(w.requests)) };
    expireHolds(w);
    const result = work(w);
    const save = db.prepare("INSERT INTO appointments (clinic, id, version, status, data) VALUES (?, ?, ?, ?, ?) ON CONFLICT (clinic, id) DO UPDATE SET version = excluded.version, status = excluded.status, data = excluded.data");
    for (const a of w.appointments) if (versions.get(a.id) !== a.version) save.run(clinic, a.id, a.version, a.status, JSON.stringify(a));
    const log = db.prepare("INSERT INTO appointment_log (clinic, id, appointment, kind, at, data) VALUES (?, ?, ?, ?, ?, ?)");
    for (const e of w.log.slice(sizes.log)) log.run(clinic, e.id, e.apptId, e.kind, e.at, JSON.stringify(e));
    const record = db.prepare("INSERT INTO records (clinic, kind, id, data) VALUES (?, ?, ?, ?)");
    for (const kind of lists) w[kind].slice(sizes[kind]).forEach((x, i) => record.run(clinic, kind, String(sizes[kind] + i), JSON.stringify(x)));
    for (const kind of ["patients", "requests"] as const) for (const [id, x] of Object.entries(w[kind])) if (!known[kind].has(id)) record.run(clinic, kind, id, JSON.stringify(x));
    db.exec("COMMIT");
    return result;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export function load(clinic: string, db: Db = defaultDb()): Workspace {
  const w = read(db, clinic);
  // حجز انتهت صلاحيته: تُكتب الحالة والحدث قبل العرض.
  if (w.appointments.some((a) => a.status === "pending" && a.holdUntil && a.holdUntil <= w.now)) {
    transact(clinic, () => null, db);
    return read(db, clinic);
  }
  return w;
}
