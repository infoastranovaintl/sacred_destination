"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import {
  currencySettings,
  enquiries,
  enquiryNotes,
  roles,
  supportMessages,
  supportTickets,
  userRoles,
  users,
} from "@/db/schema";
import { getAppUrl } from "@/config/env";
import { destroyAllUserSessions, assertPermission } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import {
  ENQUIRY_STATUS_LABELS,
  PERMISSIONS,
  SUPPORT_STATUS_LABELS,
} from "@/lib/permissions";
import { adminCurrencySchema, flattenZodErrors } from "@/lib/validation/schemas";
import { writeAuditLog } from "@/server/services/audit-service";
import { createNotification, notifyStaff, sendEmail } from "@/server/services/notification-service";
import {
  completeAction,
  formList,
  formNullable,
  formText,
  isValidUuid,
  requireText,
} from "./admin-helpers";

/* ────────────────────────────── enquiries ────────────────────────────── */

export async function updateEnquiryFormAction(formData: FormData): Promise<never> {
  const id = formText(formData, "id");
  return completeAction(`/admin/enquiries/${id}`, async () => {
    const actor = await assertPermission(PERMISSIONS.ENQUIRIES_MANAGE);
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Enquiry is invalid.");
    const db = await getDb();
    const rows = await db.select().from(enquiries).where(eq(enquiries.id, id)).limit(1);
    const enquiry = rows[0];
    if (!enquiry) throw new AppError("NOT_FOUND", "Enquiry not found.");
    const status = formText(formData, "status");
    if (!(status in ENQUIRY_STATUS_LABELS)) throw new AppError("VALIDATION", "Choose a valid enquiry status.");
    const hasAssignedField = formData.has("assignedTo");
    const assignedTo = hasAssignedField ? formNullable(formData, "assignedTo") : enquiry.assignedTo;
    if (assignedTo && !isValidUuid(assignedTo)) throw new AppError("VALIDATION", "Choose a valid staff member.");
    await db
      .update(enquiries)
      .set({ status: status as typeof enquiry.status, assignedTo, updatedAt: new Date() })
      .where(eq(enquiries.id, id));
    await writeAuditLog({
      actor,
      action: "enquiry.updated",
      entityType: "enquiry",
      entityId: id,
      description: `Enquiry from ${enquiry.name} marked ${ENQUIRY_STATUS_LABELS[status]}${assignedTo ? " and assigned" : ""}.`,
      metadata: { from: enquiry.status, to: status, assignedTo },
    });
    revalidatePath("/admin/enquiries");
    revalidatePath(`/admin/enquiries/${id}`);
    return "Enquiry updated.";
  });
}

export async function addEnquiryNoteFormAction(formData: FormData): Promise<never> {
  const id = formText(formData, "id");
  return completeAction(`/admin/enquiries/${id}`, async () => {
    const actor = await assertPermission(PERMISSIONS.ENQUIRIES_MANAGE);
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Enquiry is invalid.");
    const body = requireText(formText(formData, "body"), "Note", 2, 4000);
    const db = await getDb();
    const rows = await db.select({ id: enquiries.id, name: enquiries.name }).from(enquiries).where(eq(enquiries.id, id)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Enquiry not found.");
    await db.insert(enquiryNotes).values({ enquiryId: id, authorId: actor.id, body });
    await db.update(enquiries).set({ updatedAt: new Date() }).where(eq(enquiries.id, id));
    await writeAuditLog({
      actor,
      action: "enquiry.note_added",
      entityType: "enquiry",
      entityId: id,
      description: `Internal note added to enquiry from ${rows[0].name}.`,
    });
    revalidatePath(`/admin/enquiries/${id}`);
    return "Internal note added.";
  });
}

/* ────────────────────────────── support ────────────────────────────── */

export async function replySupportFormAction(formData: FormData): Promise<never> {
  const ticketId = formText(formData, "ticketId");
  return completeAction(`/admin/support/${ticketId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.SUPPORT_MANAGE);
    if (!isValidUuid(ticketId)) throw new AppError("VALIDATION", "Support request is invalid.");
    const body = requireText(formText(formData, "body"), "Reply", 2, 5000);
    const db = await getDb();
    const rows = await db
      .select({ ticket: supportTickets, customerName: users.fullName, customerEmail: users.email })
      .from(supportTickets)
      .innerJoin(users, eq(users.id, supportTickets.userId))
      .where(eq(supportTickets.id, ticketId))
      .limit(1);
    const row = rows[0];
    if (!row) throw new AppError("NOT_FOUND", "Support request not found.");
    const ticket = row.ticket;
    if (ticket.status === "closed") throw new AppError("CONFLICT", "This request is closed. Change its status before replying.");

    const requestedStatus = formText(formData, "status");
    const nextStatus =
      requestedStatus && ["in_progress", "waiting_customer", "resolved"].includes(requestedStatus)
        ? (requestedStatus as "in_progress" | "waiting_customer" | "resolved")
        : "waiting_customer";

    const now = new Date();
    await db.transaction(async (tx) => {
      await tx.insert(supportMessages).values({ ticketId, senderId: actor.id, body, isInternal: false });
      await tx.update(supportTickets).set({ status: nextStatus, updatedAt: now }).where(eq(supportTickets.id, ticketId));
    });

    await createNotification({
      userId: ticket.userId,
      type: "support_reply",
      title: `Reply to ${ticket.ticketNumber}`,
      body: `Our team replied to "${ticket.subject}". Open the conversation to read the message.`,
      link: `/dashboard/support/${ticket.id}`,
    });
    const emailResult = await sendEmail({
      to: row.customerEmail,
      template: "support_reply",
      userId: ticket.userId,
      data: { name: row.customerName, ticketNumber: ticket.ticketNumber, url: `${getAppUrl()}/dashboard/support/${ticket.id}` },
    });
    await writeAuditLog({
      actor,
      action: "support.reply_sent",
      entityType: "support_ticket",
      entityId: ticketId,
      description: `Reply sent to ${row.customerEmail} on ${ticket.ticketNumber}. Status: ${SUPPORT_STATUS_LABELS[nextStatus]}.`,
      metadata: { emailStatus: emailResult.status, status: nextStatus },
    });
    revalidatePath(`/admin/support/${ticketId}`);
    revalidatePath("/admin/support");
    revalidatePath("/dashboard/support");
    revalidatePath(`/dashboard/support/${ticketId}`);
    return `Reply sent. The customer received an in-app notification.${
      emailResult.status === "sent" ? " Email sent." : emailResult.status === "skipped" ? " Email was skipped (no email provider configured)." : " Email delivery failed; check the email log."
    }`;
  });
}

export async function addSupportInternalNoteFormAction(formData: FormData): Promise<never> {
  const ticketId = formText(formData, "ticketId");
  return completeAction(`/admin/support/${ticketId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.SUPPORT_MANAGE);
    if (!isValidUuid(ticketId)) throw new AppError("VALIDATION", "Support request is invalid.");
    const body = requireText(formText(formData, "body"), "Internal note", 2, 5000);
    const db = await getDb();
    const rows = await db.select({ ticketNumber: supportTickets.ticketNumber }).from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Support request not found.");
    await db.insert(supportMessages).values({ ticketId, senderId: actor.id, body, isInternal: true });
    await db.update(supportTickets).set({ updatedAt: new Date() }).where(eq(supportTickets.id, ticketId));
    await writeAuditLog({
      actor,
      action: "support.internal_note_added",
      entityType: "support_ticket",
      entityId: ticketId,
      description: `Internal note added to ${rows[0].ticketNumber}.`,
    });
    revalidatePath(`/admin/support/${ticketId}`);
    return "Internal note added. The customer cannot see internal notes.";
  });
}

export async function updateSupportTicketFormAction(formData: FormData): Promise<never> {
  const ticketId = formText(formData, "ticketId");
  return completeAction(`/admin/support/${ticketId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.SUPPORT_MANAGE);
    if (!isValidUuid(ticketId)) throw new AppError("VALIDATION", "Support request is invalid.");
    const db = await getDb();
    const rows = await db.select().from(supportTickets).where(eq(supportTickets.id, ticketId)).limit(1);
    const ticket = rows[0];
    if (!ticket) throw new AppError("NOT_FOUND", "Support request not found.");
    const status = formText(formData, "status");
    if (!(status in SUPPORT_STATUS_LABELS)) throw new AppError("VALIDATION", "Choose a valid status.");
    const priority = formText(formData, "priority");
    if (!["low", "normal", "high", "urgent"].includes(priority)) throw new AppError("VALIDATION", "Choose a valid priority.");
    const hasAssignedField = formData.has("assignedTo");
    const assignedTo = hasAssignedField ? formNullable(formData, "assignedTo") : ticket.assignedTo;
    if (assignedTo && !isValidUuid(assignedTo)) throw new AppError("VALIDATION", "Choose a valid staff member.");
    await db
      .update(supportTickets)
      .set({ status: status as typeof ticket.status, priority, assignedTo, updatedAt: new Date() })
      .where(eq(supportTickets.id, ticketId));
    await writeAuditLog({
      actor,
      action: "support.ticket_updated",
      entityType: "support_ticket",
      entityId: ticketId,
      description: `Support request ${ticket.ticketNumber} updated: ${SUPPORT_STATUS_LABELS[status]}, priority ${priority}.`,
      metadata: { fromStatus: ticket.status, toStatus: status, priority, assignedTo },
    });
    if (ticket.status !== status && ["resolved", "closed"].includes(status)) {
      await createNotification({
        userId: ticket.userId,
        type: "support_status",
        title: `${ticket.ticketNumber} is now ${SUPPORT_STATUS_LABELS[status].toLowerCase()}`,
        body: `Your support request "${ticket.subject}" was marked ${SUPPORT_STATUS_LABELS[status].toLowerCase()}.`,
        link: `/dashboard/support/${ticket.id}`,
      });
    }
    revalidatePath(`/admin/support/${ticketId}`);
    revalidatePath("/admin/support");
    return "Support request updated.";
  });
}

/* ────────────────────────────── users & roles ────────────────────────────── */

async function loadUserWithRoles(userId: string) {
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AppError("NOT_FOUND", "User not found.");
  const roleRows = await db
    .select({ id: roles.id, name: roles.name })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, userId));
  return { user, roleIds: roleRows.map((r) => r.id), roleNames: roleRows.map((r) => r.name) };
}

export async function updateUserStatusFormAction(formData: FormData): Promise<never> {
  const userId = formText(formData, "userId");
  return completeAction(`/admin/users/${userId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.USERS_MANAGE);
    if (!isValidUuid(userId)) throw new AppError("VALIDATION", "User is invalid.");
    const status = formText(formData, "status");
    if (!["active", "disabled", "pending"].includes(status)) throw new AppError("VALIDATION", "Choose a valid account status.");
    if (userId === actor.id) throw new AppError("FORBIDDEN", "You cannot change the status of your own account.");
    const { user, roleNames } = await loadUserWithRoles(userId);
    const actorIsSuper = actor.roles.includes("super_admin");
    if (roleNames.includes("super_admin") && !actorIsSuper) {
      throw new AppError("FORBIDDEN", "Only a super admin can change the status of a super admin account.");
    }
    if (user.status === "active" && status === "disabled" && roleNames.includes("super_admin")) {
      const db = await getDb();
      const others = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .innerJoin(users, eq(users.id, userRoles.userId))
        .where(and(eq(roles.name, "super_admin"), eq(users.status, "active"), ne(users.id, userId)));
      if (Number(others[0]?.count ?? 0) === 0) {
        throw new AppError("CONFLICT", "At least one active super admin account must remain.");
      }
    }
    const db = await getDb();
    await db.update(users).set({ status: status as typeof user.status, updatedAt: new Date() }).where(eq(users.id, userId));
    if (status === "disabled") await destroyAllUserSessions(userId);
    await writeAuditLog({
      actor,
      action: "user.status_changed",
      entityType: "user",
      entityId: userId,
      description: `Account ${user.email} status changed from ${user.status} to ${status}.`,
      metadata: { from: user.status, to: status },
    });
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${userId}`);
    return `Account status for ${user.email} set to ${status}${status === "disabled" ? ". All sessions were signed out." : "."}`;
  });
}

export async function updateUserRolesFormAction(formData: FormData): Promise<never> {
  const userId = formText(formData, "userId");
  return completeAction(`/admin/users/${userId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.ROLES_MANAGE);
    if (!isValidUuid(userId)) throw new AppError("VALIDATION", "User is invalid.");
    if (userId === actor.id) throw new AppError("FORBIDDEN", "You cannot change your own roles.");
    const requestedIds = [...new Set(formList(formData, "roleIds"))];
    if (!requestedIds.length) throw new AppError("VALIDATION", "Assign at least one role.");
    const db = await getDb();
    const allRoles = await db.select().from(roles);
    const requestedRoles = requestedIds.map((id) => allRoles.find((role) => role.id === id)).filter((role): role is (typeof allRoles)[number] => Boolean(role));
    if (requestedRoles.length !== requestedIds.length) throw new AppError("VALIDATION", "One or more roles are invalid.");
    const requestedNames = requestedRoles.map((role) => role.name);
    const actorIsSuper = actor.roles.includes("super_admin");
    const { user, roleIds, roleNames } = await loadUserWithRoles(userId);
    const targetIsSuper = roleNames.includes("super_admin");

    if (targetIsSuper && !actorIsSuper) {
      throw new AppError("FORBIDDEN", "Only a super admin can change the roles of a super admin account.");
    }
    if (!actorIsSuper) {
      if (requestedNames.includes("super_admin")) throw new AppError("FORBIDDEN", "Only a super admin can grant the super admin role.");
      if (requestedNames.includes("admin") && !roleNames.includes("admin")) {
        throw new AppError("FORBIDDEN", "Only a super admin can grant the admin role.");
      }
    }
    if (targetIsSuper && !requestedNames.includes("super_admin")) {
      const otherSupers = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .innerJoin(users, eq(users.id, userRoles.userId))
        .where(and(eq(roles.name, "super_admin"), eq(users.status, "active"), ne(users.id, userId)));
      if (Number(otherSupers[0]?.count ?? 0) === 0) {
        throw new AppError("CONFLICT", "At least one active super admin account must keep the super admin role.");
      }
    }

    const before = [...roleIds].sort().join(",");
    const after = [...requestedIds].sort().join(",");
    if (before === after) return "No role changes were needed.";

    await db.transaction(async (tx) => {
      await tx.delete(userRoles).where(eq(userRoles.userId, userId));
      await tx.insert(userRoles).values(requestedIds.map((roleId) => ({ userId, roleId, assignedBy: actor.id })));
      await tx.update(users).set({ updatedAt: new Date() }).where(eq(users.id, userId));
    });

    const added = requestedNames.filter((name) => !roleNames.includes(name));
    const removed = roleNames.filter((name) => !requestedNames.includes(name));
    await writeAuditLog({
      actor,
      action: "user.roles_changed",
      entityType: "user",
      entityId: userId,
      description: `Roles for ${user.email} updated. Added: ${added.join(", ") || "none"}; removed: ${removed.join(", ") || "none"}.`,
      metadata: { before: roleNames, after: requestedNames },
    });
    await createNotification({
      userId,
      type: "account_roles_changed",
      title: "Your account access was updated",
      body: `An administrator updated your roles. You now have: ${requestedNames.join(", ")}. Sign out and back in if links do not update.`,
    });
    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${userId}`);
    return `Roles for ${user.email} updated.`;
  });
}

/* ────────────────────────────── currency ────────────────────────────── */

export async function updateCurrencyFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/currency", async () => {
    const actor = await assertPermission(PERMISSIONS.CURRENCY_MANAGE);
    const parsed = adminCurrencySchema.safeParse({
      defaultCurrency: formText(formData, "defaultCurrency"),
      nprPerUsd: formText(formData, "nprPerUsd"),
      nprSymbol: formText(formData, "nprSymbol"),
      usdSymbol: formText(formData, "usdSymbol"),
      decimalPlaces: formText(formData, "decimalPlaces"),
      roundingMode: formText(formData, "roundingMode"),
    });
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      throw new AppError("VALIDATION", issue.message, { field: issue.field });
    }
    const db = await getDb();
    const data = parsed.data;
    const now = new Date();
    const values = {
      defaultCurrency: data.defaultCurrency,
      nprPerUsd: data.nprPerUsd.toFixed(6),
      nprSymbol: data.nprSymbol,
      usdSymbol: data.usdSymbol,
      decimalPlaces: data.decimalPlaces,
      roundingMode: data.roundingMode,
      updatedBy: actor.id,
      updatedAt: now,
    };
    await db
      .insert(currencySettings)
      .values({ id: 1, ...values })
      .onConflictDoUpdate({ target: currencySettings.id, set: values });
    await writeAuditLog({
      actor,
      action: "currency.updated",
      entityType: "currency_settings",
      entityId: "1",
      description: `Currency settings updated: default ${data.defaultCurrency}, NPR per USD ${data.nprPerUsd}.`,
      metadata: { ...data },
    });
    revalidatePath("/", "layout");
    revalidatePath("/admin/currency");
    revalidatePath("/admin/reports");
    return "Currency settings saved. Existing booking snapshots keep the rate used when they were created.";
  });
}

void notifyStaff;
