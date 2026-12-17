"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { newsletterSubscribers } from "@/db/schema";
import { toActionError, type ActionResult } from "@/lib/errors";
import { getClientIp } from "@/lib/auth/session";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { newsletterSchema } from "@/lib/validation/schemas";

export async function subscribeNewsletterAction(input: { email: string }): Promise<ActionResult> {
  try {
    const parsed = newsletterSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Enter a valid email address.", field: "email" };
    }
    const ip = await getClientIp();
    await enforceRateLimit("newsletter", ip, 8, 10 * 60, "Too many subscription attempts. Please try again later.");
    const db = await getDb();
    await db
      .insert(newsletterSubscribers)
      .values({ email: parsed.data.email, status: "subscribed" })
      .onConflictDoUpdate({
        target: newsletterSubscribers.email,
        set: { status: "subscribed" },
      });
    revalidatePath("/");
    return { ok: true, message: "You are on the list. Look out for our next letter from the road." };
  } catch (error) {
    return toActionError(error);
  }
}

void sql;
