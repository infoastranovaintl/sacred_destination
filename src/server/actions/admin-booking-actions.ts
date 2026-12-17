"use server";

import { revalidatePath } from "next/cache";
import { assertPermission } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { BOOKING_STATUS_LABELS, PERMISSIONS } from "@/lib/permissions";
import { bookingRequestSchema, flattenZodErrors } from "@/lib/validation/schemas";
import type { BookingStatus } from "@/types/booking";
import {
  addBookingDocument,
  addBookingNote,
  assignBooking,
  createAndSendQuotation,
  updateBookingStatus,
  type QuotationAdjustmentInput,
} from "@/server/services/booking-service";
import { completeAction, formCheckbox, formNullable, formText, isValidUuid } from "./admin-helpers";

function revalidateBooking(bookingId?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/bookings");
  revalidatePath("/manager");
  revalidatePath("/staff");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/bookings");
  if (bookingId) revalidatePath(`/admin/bookings/${bookingId}`);
}

export async function updateBookingStatusFormAction(formData: FormData): Promise<never> {
  const bookingId = formText(formData, "bookingId");
  return completeAction(`/admin/bookings/${bookingId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.BOOKINGS_MANAGE);
    const toStatus = formText(formData, "toStatus") as BookingStatus;
    if (!isValidUuid(bookingId)) throw new AppError("VALIDATION", "Booking reference is invalid.");
    if (!(toStatus in BOOKING_STATUS_LABELS)) throw new AppError("VALIDATION", "Choose a valid status.");
    const note = formText(formData, "note").slice(0, 1000);
    await updateBookingStatus({ bookingId, toStatus, note: note || undefined, actor });
    revalidateBooking(bookingId);
    return `Booking status changed to ${BOOKING_STATUS_LABELS[toStatus]}.`;
  });
}

export async function assignBookingFormAction(formData: FormData): Promise<never> {
  const bookingId = formText(formData, "bookingId");
  return completeAction(`/admin/bookings/${bookingId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.BOOKINGS_ASSIGN);
    const staffId = formNullable(formData, "staffId");
    if (!isValidUuid(bookingId)) throw new AppError("VALIDATION", "Booking reference is invalid.");
    if (staffId && !isValidUuid(staffId)) throw new AppError("VALIDATION", "Choose a valid staff member.");
    await assignBooking({ bookingId, staffId, actor });
    revalidateBooking(bookingId);
    return staffId ? "Booking assigned." : "Booking unassigned.";
  });
}

export async function addBookingNoteFormAction(formData: FormData): Promise<never> {
  const bookingId = formText(formData, "bookingId");
  return completeAction(`/admin/bookings/${bookingId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.BOOKINGS_MANAGE);
    if (!isValidUuid(bookingId)) throw new AppError("VALIDATION", "Booking reference is invalid.");
    await addBookingNote({ bookingId, body: formText(formData, "body"), actor });
    revalidateBooking(bookingId);
    return "Internal note added. Customers cannot see internal notes.";
  });
}

export async function sendQuotationFormAction(formData: FormData): Promise<never> {
  const bookingId = formText(formData, "bookingId");
  return completeAction(`/admin/bookings/${bookingId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.QUOTATIONS_MANAGE);
    if (!isValidUuid(bookingId)) throw new AppError("VALIDATION", "Booking reference is invalid.");
    const validUntil = formNullable(formData, "validUntil") ?? undefined;
    const notes = formText(formData, "notes");
    const adjustmentText = formText(formData, "adjustments");
    const adjustments: QuotationAdjustmentInput[] = [];
    for (const rawLine of adjustmentText.split("\n")) {
      const line = rawLine.trim();
      if (!line) continue;
      const separator = line.lastIndexOf("|");
      if (separator === -1) {
        throw new AppError("VALIDATION", "Write each adjustment as: Description | amount (for example: Private airport transfer | 45).");
      }
      adjustments.push({ description: line.slice(0, separator).trim(), amount: line.slice(separator + 1).trim() });
    }
    const result = await createAndSendQuotation({ bookingId, notes: notes || undefined, validUntil, adjustments, actor });
    revalidateBooking(bookingId);
    const emailNote =
      result.emailStatus === "sent"
        ? "Email sent to the lead traveller."
        : result.emailStatus === "skipped"
          ? "Email delivery was skipped because no email provider is configured; an in-app notification was recorded for registered customers."
          : "The email provider rejected the message. Check the email log for details; the quotation is still recorded.";
    return `Quotation v${result.quotation.version} sent. ${emailNote}`;
  });
}

export async function uploadBookingDocumentFormAction(formData: FormData): Promise<never> {
  const bookingId = formText(formData, "bookingId");
  return completeAction(`/admin/bookings/${bookingId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.BOOKINGS_MANAGE);
    if (!isValidUuid(bookingId)) throw new AppError("VALIDATION", "Booking reference is invalid.");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new AppError("VALIDATION", "Choose a PDF or image file to upload.");
    const doc = await addBookingDocument({
      bookingId,
      file,
      name: formText(formData, "name") || file.name,
      kind: formText(formData, "kind") || "other",
      visibleToCustomer: formCheckbox(formData, "visibleToCustomer"),
      actor,
    });
    revalidateBooking(bookingId);
    revalidatePath("/dashboard/documents");
    return `Document "${doc.name}" uploaded${doc.visibleToCustomer ? " and shared with the customer" : " as an internal document"}.`;
  });
}

export async function createManualBookingFormAction(formData: FormData): Promise<never> {
  const raw = {
    packageId: formNullable(formData, "packageId"),
    destinationId: formText(formData, "destinationId"),
    departureId: null,
    currency: formText(formData, "currency") || "USD",
    departureDate: formText(formData, "departureDate"),
    returnDate: formText(formData, "returnDate"),
    dateFlexible: formCheckbox(formData, "dateFlexible"),
    adults: formText(formData, "adults") || "1",
    children: formText(formData, "children") || "0",
    infants: formText(formData, "infants") || "0",
    selectedOptionIds: formData
      .getAll("selectedOptionIds")
      .filter((value): value is string => typeof value === "string" && isValidUuid(value)),
    leadName: formText(formData, "leadName"),
    leadEmail: formText(formData, "leadEmail"),
    leadPhone: formText(formData, "leadPhone"),
    country: formText(formData, "country"),
    specialRequests: formText(formData, "specialRequests"),
    emergencyContactName: formText(formData, "emergencyContactName"),
    emergencyContactPhone: formText(formData, "emergencyContactPhone"),
  };
  return completeAction("/admin/bookings/new", async () => {
    const actor = await assertPermission(PERMISSIONS.BOOKINGS_MANAGE);
    const parsed = bookingRequestSchema.safeParse(raw);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      throw new AppError("VALIDATION", issue.message, { field: issue.field });
    }
    const initialStatusRaw = formText(formData, "initialStatus");
    if (parsed.data.packageId && !parsed.data.packageId.trim()) parsed.data.packageId = null;
    if (parsed.data.departureId && !parsed.data.departureId.trim()) parsed.data.departureId = null;
    const assignedTo = formNullable(formData, "assignedTo");
    if (assignedTo && !isValidUuid(assignedTo)) throw new AppError("VALIDATION", "Choose a valid staff member.");
    const { createBookingRequest } = await import("@/server/services/booking-service");
    const booking = await createBookingRequest(parsed.data, {
      source: "manual",
      actor,
      initialStatus: initialStatusRaw === "pending_review" ? "pending_review" : "draft",
      assignedTo,
    });
    revalidateBooking(booking.id);
    return {
      path: `/admin/bookings/${booking.id}`,
      message: `Manual booking ${booking.reference} created.${booking.snapshot.isCustomQuote ? " Custom trips need line items before a quotation can be sent." : ""}`,
    };
  });
}
