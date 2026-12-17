import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";
import type { AuthUser } from "@/lib/auth/session";

export async function writeAuditLog(input: {
  actor?: Pick<AuthUser, "id" | "email"> | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  description: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(auditLogs).values({
      userId: input.actor?.id ?? null,
      actorEmail: input.actor?.email ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      description: input.description,
      metadata: input.metadata ?? {},
      ipAddress: input.ipAddress ?? null,
    });
  } catch (error) {
    // Audit logging should never silently hide the original action failure; log to server console.
    console.error("[audit] failed to write audit log", error);
  }
}
