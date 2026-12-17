"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import {
  bookings,
  destinations,
  notifications,
  packages,
  reviews,
  savedDestinations,
  savedPackages,
  supportMessages,
  supportTickets,
} from "@/db/schema";
import { assertUser, getClientIp } from "@/lib/auth/session";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import { PERMISSIONS } from "@/lib/permissions";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { generateTicketNumber } from "@/lib/ids";
import {
  flattenZodErrors,
  reviewSchema,
  supportReplySchema,
  supportTicketSchema,
} from "@/lib/validation/schemas";
import { writeAuditLog } from "@/server/services/audit-service";
import { respondToQuotation } from "@/server/services/booking-service";
import { createNotification, notifyStaff } from "@/server/services/notification-service";

export async function toggleSavedDestinationAction(input: { destinationId: string }): Promise<ActionResult<{ saved: boolean }>> {
  try {
    const user = await assertUser();
    const db = await getDb();
    const destination = await db.select({ id: destinations.id }).from(destinations).where(eq(destinations.id, input.destinationId)).limit(1);
    if (!destination[0]) throw new AppError("NOT_FOUND", "Destination not found.");
    const existing = await db
      .select()
      .from(savedDestinations)
      .where(and(eq(savedDestinations.userId, user.id), eq(savedDestinations.destinationId, input.destinationId)))
      .limit(1);
    if (existing[0]) {
      await db
        .delete(savedDestinations)
        .where(and(eq(savedDestinations.userId, user.id), eq(savedDestinations.destinationId, input.destinationId)));
    } else {
      await db.insert(savedDestinations).values({ userId: user.id, destinationId: input.destinationId }).onConflictDoNothing();
    }
    revalidatePath("/dashboard/saved");
    revalidatePath("/dashboard");
    return { ok: true, data: { saved: !existing[0] } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function toggleSavedPackageAction(input: { packageId: string }): Promise<ActionResult<{ saved: boolean }>> {
  try {
    const user = await assertUser();
    const db = await getDb();
    const pkg = await db.select({ id: packages.id }).from(packages).where(eq(packages.id, input.packageId)).limit(1);
    if (!pkg[0]) throw new AppError("NOT_FOUND", "Travel package not found.");
    const existing = await db
      .select()
      .from(savedPackages)
      .where(and(eq(savedPackages.userId, user.id), eq(savedPackages.packageId, input.packageId)))
      .limit(1);
    if (existing[0]) {
      await db.delete(savedPackages).where(and(eq(savedPackages.userId, user.id), eq(savedPackages.packageId, input.packageId)));
    } else {
      await db.insert(savedPackages).values({ userId: user.id, packageId: input.packageId }).onConflictDoNothing();
    }
    revalidatePath("/dashboard/saved");
    revalidatePath("/dashboard");
    return { ok: true, data: { saved: !existing[0] } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function submitReviewAction(input: { bookingId: string; rating: number; title: string; body: string }): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const parsed = reviewSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const db = await getDb();
    const data = parsed.data;
    const bookingRows = await db.select().from(bookings).where(eq(bookings.id, data.bookingId)).limit(1);
    const booking = bookingRows[0];
    if (!booking || booking.userId !== user.id) {
      return { ok: false, error: "That trip is not available for a review.", field: "bookingId" };
    }
    if (booking.status !== "completed") {
      return { ok: false, error: "Reviews can be shared after a trip is marked completed.", field: "bookingId" };
    }
    const existing = await db.select({ id: reviews.id }).from(reviews).where(eq(reviews.bookingId, booking.id)).limit(1);
    if (existing[0]) {
      return { ok: false, error: "You have already submitted a review for this trip.", field: "bookingId" };
    }
    const inserted = await db
      .insert(reviews)
      .values({
        userId: user.id,
        bookingId: booking.id,
        packageId: booking.packageId,
        destinationId: booking.destinationId,
        rating: data.rating,
        title: data.title,
        body: data.body,
        status: "pending",
      })
      .returning();
    await notifyStaff({
      permission: PERMISSIONS.REVIEWS_MODERATE,
      type: "review_submitted",
      title: "New review awaiting moderation",
      body: `${user.fullName} submitted a ${data.rating}-star review for booking ${booking.reference}.`,
      link: "/admin/reviews",
    });
    await writeAuditLog({
      actor: user,
      action: "review.submitted",
      entityType: "review",
      entityId: inserted[0].id,
      description: `${user.email} submitted a review for booking ${booking.reference}.`,
    });
    revalidatePath("/dashboard/reviews");
    revalidatePath("/admin/reviews");
    return { ok: true, message: "Thank you. Your review is now awaiting moderation." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function createSupportTicketAction(input: {
  subject: string;
  category: string;
  bookingId?: string;
  message: string;
}): Promise<ActionResult<{ ticketId: string; ticketNumber: string }>> {
  try {
    const user = await assertUser();
    const parsed = supportTicketSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const ip = await getClientIp();
    await enforceRateLimit("support_ticket", `${user.id}:${ip}`, 8, 10 * 60, "You have opened several support requests recently. Please wait a few minutes.");
    const db = await getDb();
    const data = parsed.data;
    let bookingId: string | null = null;
    if (data.bookingId) {
      const bookingRows = await db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.id, data.bookingId), eq(bookings.userId, user.id))).limit(1);
      if (!bookingRows[0]) return { ok: false, error: "Choose one of your own bookings.", field: "bookingId" };
      bookingId = bookingRows[0].id;
    }
    const ticketNumber = generateTicketNumber();
    const ticket = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(supportTickets)
        .values({
          ticketNumber,
          userId: user.id,
          bookingId,
          subject: data.subject,
          category: data.category,
          status: "open",
        })
        .returning();
      await tx.insert(supportMessages).values({
        ticketId: inserted[0].id,
        senderId: user.id,
        body: data.message,
        isInternal: false,
      });
      return inserted[0];
    });
    await notifyStaff({
      permission: PERMISSIONS.SUPPORT_MANAGE,
      type: "support_ticket_created",
      title: "New support request",
      body: `${user.fullName} opened ${ticketNumber}: ${data.subject}`,
      link: `/admin/support/${ticket.id}`,
    });
    await writeAuditLog({
      actor: user,
      action: "support.ticket_created",
      entityType: "support_ticket",
      entityId: ticket.id,
      description: `${user.email} opened support ticket ${ticketNumber}.`,
    });
    revalidatePath("/dashboard/support");
    revalidatePath("/admin/support");
    return { ok: true, data: { ticketId: ticket.id, ticketNumber } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function replySupportTicketAction(input: { ticketId: string; message: string }): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const parsed = supportReplySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: flattenZodErrors(parsed.error).message };
    const db = await getDb();
    const ticketRows = await db.select().from(supportTickets).where(eq(supportTickets.id, parsed.data.ticketId)).limit(1);
    const ticket = ticketRows[0];
    if (!ticket || ticket.userId !== user.id) throw new AppError("NOT_FOUND", "Support request not found.");
    if (ticket.status === "closed") return { ok: false, error: "This request is closed. Open a new request if you need more help." };
    await db.transaction(async (tx) => {
      await tx.insert(supportMessages).values({
        ticketId: ticket.id,
        senderId: user.id,
        body: parsed.data.message,
        isInternal: false,
      });
      await tx
        .update(supportTickets)
        .set({ status: ticket.status === "resolved" || ticket.status === "waiting_customer" ? "open" : ticket.status, updatedAt: new Date() })
        .where(eq(supportTickets.id, ticket.id));
    });
    await notifyStaff({
      permission: PERMISSIONS.SUPPORT_MANAGE,
      type: "support_customer_reply",
      title: "Customer replied to a support request",
      body: `${user.fullName} replied on ${ticket.ticketNumber}.`,
      link: `/admin/support/${ticket.id}`,
    });
    revalidatePath(`/dashboard/support/${ticket.id}`);
    revalidatePath("/dashboard/support");
    return { ok: true, message: "Message sent to our team." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function markNotificationReadAction(input: { notificationId: string }): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const db = await getDb();
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, input.notificationId), eq(notifications.userId, user.id), isNull(notifications.readAt)));
    revalidatePath("/dashboard/notifications");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (error) {
    return toActionError(error);
  }
}

export async function markAllNotificationsReadAction(): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const db = await getDb();
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    revalidatePath("/dashboard/notifications");
    revalidatePath("/dashboard");
    return { ok: true, message: "All notifications marked as read." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function respondToQuotationAction(input: {
  quotationId: string;
  response: "accept" | "changes";
  message?: string;
}): Promise<ActionResult> {
  try {
    const user = await assertUser();
    if (input.response !== "accept" && input.response !== "changes") throw new AppError("VALIDATION", "Invalid response.");
    await respondToQuotation({
      quotationId: input.quotationId,
      response: input.response,
      message: input.message?.slice(0, 1500),
      actor: user,
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/bookings");
    revalidatePath("/admin/bookings");
    return {
      ok: true,
      message: input.response === "accept" ? "Thank you. Our team will review your acceptance and confirm your booking manually." : "Your request for changes has been sent to our team.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

void sql;
void createNotification;
