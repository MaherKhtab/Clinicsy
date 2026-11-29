import { desc, eq } from "drizzle-orm";
import type { Tx } from "@/lib/db/tenant";
import { auditLogs, users } from "@/lib/db/schema";
import { redact } from "@/lib/logger";

export interface AuditEntry {
  clinicId: string | null;
  actorUserId: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
}

/** Append-only audit trail. Metadata is redacted: never store secrets or patient PII here. */
export async function audit(tx: Tx, e: AuditEntry) {
  await tx.insert(auditLogs).values({
    clinicId: e.clinicId,
    actorUserId: e.actorUserId,
    action: e.action,
    entityType: e.entityType ?? null,
    entityId: e.entityId ?? null,
    metadata: (redact(e.metadata ?? {}) as Record<string, unknown>) ?? {},
  });
}

export async function listAudit(tx: Tx, clinicId: string | null, limit = 100) {
  const q = tx
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
      actorName: users.fullName,
      clinicId: auditLogs.clinicId,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(limit);
  return clinicId ? q.where(eq(auditLogs.clinicId, clinicId)) : q;
}
