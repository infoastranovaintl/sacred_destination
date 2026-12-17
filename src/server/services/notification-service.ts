import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { emailDeliveries, notifications, roles, userRoles, users } from "@/db/schema";
import { getAppUrl, getEnv } from "@/config/env";
import { emailTemplates, type EmailTemplateName } from "@/emails/templates";
import { hasPermission, STAFF_ROLE_NAMES } from "@/lib/permissions";

export type EmailResult = {
  delivered: boolean;
  status: "sent" | "failed" | "skipped";
  messageId?: string;
  reason?: string;
};

/** Sends email through Resend when configured. Always records the real outcome. */
export async function sendEmail(args: {
  to: string;
  template: EmailTemplateName;
  data?: Record<string, string>;
  userId?: string | null;
}): Promise<EmailResult> {
  const db = await getDb();
  const env = getEnv();
  const appUrl = getAppUrl();
  const rendered = emailTemplates[args.template](args.data ?? {}, appUrl);
  const baseRecord = {
    userId: args.userId ?? null,
    toEmail: args.to,
    template: args.template,
    subject: rendered.subject,
    provider: "resend",
  };

  if (!env.RESEND_API_KEY) {
    const reason = "Email provider is not configured (RESEND_API_KEY is missing).";
    await db.insert(emailDeliveries).values({
      ...baseRecord,
      status: "skipped",
      error: reason,
    });
    return { delivered: false, status: "skipped", reason };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM ?? "Sacred Destination <onboarding@resend.dev>",
        to: [args.to],
        subject: rendered.subject,
        html: rendered.html,
      }),
    });
    const payload = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) {
      const error = payload.message ?? `Email provider returned ${response.status}.`;
      await db.insert(emailDeliveries).values({ ...baseRecord, status: "failed", error });
      return { delivered: false, status: "failed", reason: error };
    }
    await db.insert(emailDeliveries).values({
      ...baseRecord,
      status: "sent",
      providerMessageId: payload.id ?? null,
    });
    return { delivered: true, status: "sent", messageId: payload.id };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown email error";
    await db.insert(emailDeliveries).values({ ...baseRecord, status: "failed", error: message });
    return { delivered: false, status: "failed", reason: message };
  }
}

export async function createNotification(input: {
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.insert(notifications).values({
    userId: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    link: input.link ?? null,
  });
}

export async function getStaffRecipients(permission?: string): Promise<Array<{ id: string; email: string; fullName: string }>> {
  const db = await getDb();
  const roleNames = STAFF_ROLE_NAMES as string[];
  const rows = await db
    .select({ id: users.id, email: users.email, fullName: users.fullName, roleName: roles.name })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(users.status, "active"), inArray(roles.name, roleNames)));

  if (!permission) {
    const seen = new Set<string>();
    return rows.filter((row) => (seen.has(row.id) ? false : (seen.add(row.id), true)));
  }

  // Resolve each staff member's permissions to decide who receives the notification.
  const { rolePermissions, permissions } = await import("@/db/schema");
  const permRows = await db
    .select({ roleName: roles.name, key: permissions.key })
    .from(rolePermissions)
    .innerJoin(roles, eq(roles.id, rolePermissions.roleId))
    .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId));
  const rolesWithPermission = new Set(
    permRows.filter((row) => row.key === permission || hasPermission([row.key], permission)).map((row) => row.roleName),
  );
  const seen = new Set<string>();
  return rows
    .filter((row) => rolesWithPermission.has(row.roleName) && !seen.has(row.id))
    .filter((row) => (seen.add(row.id), true));
}

/** In-app notification for all staff members who hold the permission. */
export async function notifyStaff(input: {
  permission?: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
}): Promise<void> {
  const recipients = await getStaffRecipients(input.permission);
  if (!recipients.length) return;
  const db = await getDb();
  await db.insert(notifications).values(
    recipients.map((recipient) => ({
      userId: recipient.id,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link ?? null,
    })),
  );
}
