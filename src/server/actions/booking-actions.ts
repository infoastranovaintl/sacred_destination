"use server";

import { revalidatePath } from "next/cache";
import { getClientIp, getCurrentUser } from "@/lib/auth/session";
import { toActionError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  bookingRequestSchema,
  flattenZodErrors,
  quoteInputSchema,
  type BookingRequestInput,
  type QuoteInput,
} from "@/lib/validation/schemas";
import type { QuoteResult } from "@/types/booking";
import { calculateQuote, createBookingRequest } from "@/server/services/booking-service";

export async function calculateQuoteAction(input: QuoteInput): Promise<QuoteResult> {
  try {
    const parsed = quoteInputSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const ip = await getClientIp();
    const limit = await checkRateLimit("quote_preview", ip || "anonymous", 180, 60);
    if (!limit.allowed) {
      return { ok: false, error: "Too many estimate requests. Please wait a moment and try again." };
    }
    return await calculateQuote(parsed.data);
  } catch (error) {
    const failure = toActionError(error);
    return { ok: false, error: failure.error, field: failure.field };
  }
}

export async function createBookingRequestAction(input: BookingRequestInput): Promise<
  | { ok: true; data: { reference: string; bookingId: string; trackingUrl: string; signedIn: boolean } }
  | { ok: false; error: string; field?: string; code?: string }
> {
  try {
    const parsed = bookingRequestSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field, code: "VALIDATION" };
    }
    const ip = await getClientIp();
    const user = await getCurrentUser();
    const limit = await checkRateLimit("booking_request", user ? `user:${user.id}` : `ip:${ip || "anonymous"}`, 8, 60 * 60);
    if (!limit.allowed) {
      return {
        ok: false,
        error: "You have submitted several trip requests recently. Please wait a little or contact our team directly.",
        code: "RATE_LIMITED",
      };
    }
    const booking = await createBookingRequest(parsed.data, {
      source: "online",
      actor: user ?? undefined,
      customerUserId: user?.id ?? null,
    });
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/bookings");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin");
    const trackingUrl = user ? `/dashboard/bookings/${booking.id}?created=1` : `/booking/confirmation/${booking.reference}`;
    return {
      ok: true,
      data: { reference: booking.reference, bookingId: booking.id, trackingUrl, signedIn: Boolean(user) },
    };
  } catch (error) {
    return toActionError(error);
  }
}
