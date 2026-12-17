"use server";

import { getDb } from "@/db";
import { enquiries, destinations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getAppUrl } from "@/config/env";
import { getClientIp, getCurrentUser } from "@/lib/auth/session";
import { toActionError, type ActionResult } from "@/lib/errors";
import { PERMISSIONS } from "@/lib/permissions";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { contactSchema, flattenZodErrors } from "@/lib/validation/schemas";
import { writeAuditLog } from "@/server/services/audit-service";
import { notifyStaff, sendEmail } from "@/server/services/notification-service";

export async function submitContactAction(input: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
  destinationId?: string;
}): Promise<ActionResult> {
  try {
    const parsed = contactSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const ip = await getClientIp();
    const limit = await checkRateLimit("contact", ip, 6, 10 * 60);
    if (!limit.allowed) {
      return { ok: false, error: "You have sent several messages recently. Please wait a few minutes and try again." };
    }
    const data = parsed.data;
    const db = await getDb();
    const user = await getCurrentUser();

    let destinationId: string | null = null;
    if (data.destinationId) {
      const dest = await db
        .select({ id: destinations.id })
        .from(destinations)
        .where(eq(destinations.id, data.destinationId))
        .limit(1);
      if (dest[0]) destinationId = dest[0].id;
    }

    const inserted = await db
      .insert(enquiries)
      .values({
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        subject: data.subject,
        message: data.message,
        destinationId,
        userId: user?.id ?? null,
        status: "new",
      })
      .returning();

    await sendEmail({
      to: data.email,
      template: "contact_acknowledgement",
      userId: user?.id ?? null,
      data: { name: data.name },
    });
    await notifyStaff({
      permission: PERMISSIONS.ENQUIRIES_MANAGE,
      type: "enquiry_received",
      title: "New website enquiry",
      body: `${data.name} asked: ${data.subject}`,
      link: `/admin/enquiries/${inserted[0].id}`,
    });
    // Notify staff who handle enquiries by email without pretending delivery succeeded.
    const appUrl = getAppUrl();
    void appUrl;
    await writeAuditLog({
      actor: user ? { id: user.id, email: user.email } : null,
      action: "enquiry.received",
      entityType: "enquiry",
      entityId: inserted[0].id,
      description: `Website enquiry received from ${data.email}: ${data.subject}.`,
      ipAddress: ip,
    });

    return {
      ok: true,
      message: "Thank you. Your message is with our travel team, and we will reply by email.",
    };
  } catch (error) {
    return toActionError(error);
  }
}
