import Decimal from "decimal.js";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  bookingDocuments,
  bookingNotes,
  bookingSelectedOptions,
  bookings,
  bookingStatusHistory,
  bookingTravellers,
  destinations,
  notifications as notificationsTable,
  packageDepartures,
  packageOptions,
  packagePricing,
  packages,
  quotations,
  roles,
  userRoles,
  users,
} from "@/db/schema";
import { getAppUrl } from "@/config/env";
import type { AuthUser } from "@/lib/auth/session";
import { formatMoney, toMoneyString } from "@/lib/currency";
import { AppError } from "@/lib/errors";
import {
  BOOKING_STATUS_LABELS,
  canTransitionBooking,
  PERMISSIONS,
  STAFF_ROLE_NAMES,
} from "@/lib/permissions";
import {
  buildCustomPricingSnapshot,
  calculatePricing,
  PricingError,
  type PricingOptionInput,
} from "@/lib/pricing/engine";
import { uploadFile } from "@/lib/storage";
import { generateReference } from "@/lib/ids";
import { isISODate, pluralize, todayISO } from "@/lib/utils";
import type {
  BookingRequestInput,
  QuoteInput,
} from "@/lib/validation/schemas";
import type {
  BookingSnapshot,
  BookingStatus,
  QuoteLineItem,
  QuoteResult,
} from "@/types/booking";
import { writeAuditLog } from "./audit-service";
import { createNotification, notifyStaff, sendEmail } from "./notification-service";
import { getCurrencySettings } from "./settings-service";

const ACTIVE_CAPACITY_STATUSES: BookingStatus[] = [
  "pending_review",
  "under_review",
  "quotation_sent",
  "awaiting_customer_response",
  "confirmed",
  "in_preparation",
  "completed",
];

async function getPackageQuoteData(packageId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      pkg: packages,
      destination: {
        id: destinations.id,
        name: destinations.name,
        slug: destinations.slug,
        status: destinations.status,
      },
    })
    .from(packages)
    .innerJoin(destinations, eq(destinations.id, packages.destinationId))
    .where(eq(packages.id, packageId))
    .limit(1);
  const row = rows[0];
  if (!row) throw new AppError("NOT_FOUND", "That travel package could not be found.");
  return row;
}

export async function getDepartureSeatsTaken(departureId: string): Promise<number> {
  const db = await getDb();
  const rows = await db
    .select({ adults: bookings.adults, children: bookings.children, infants: bookings.infants })
    .from(bookings)
    .where(
      and(
        eq(bookings.departureId, departureId),
        inArray(bookings.status, ACTIVE_CAPACITY_STATUSES),
      ),
    );
  return rows.reduce((sum, row) => sum + row.adults + row.children + row.infants, 0);
}

async function validateTripDates(input: {
  departureDate?: string;
  returnDate?: string;
  dateFlexible: boolean;
  durationDays?: number;
}): Promise<{ departureDate: string | null; returnDate: string | null }> {
  if (input.dateFlexible) return { departureDate: null, returnDate: null };
  const departureDate = input.departureDate?.trim() ?? "";
  const returnDate = input.returnDate?.trim() ?? "";
  if (!isISODate(departureDate)) {
    throw new AppError("VALIDATION", "Choose a valid departure date.", { field: "departureDate" });
  }
  if (!isISODate(returnDate)) {
    throw new AppError("VALIDATION", "Choose a valid return date.", { field: "returnDate" });
  }
  if (departureDate < todayISO()) {
    throw new AppError("VALIDATION", "Departure date cannot be in the past.", { field: "departureDate" });
  }
  if (returnDate < departureDate) {
    throw new AppError("VALIDATION", "Return date must be on or after the departure date.", { field: "returnDate" });
  }
  if (input.durationDays) {
    const dep = new Date(`${departureDate}T00:00:00Z`);
    const ret = new Date(`${returnDate}T00:00:00Z`);
    const nights = Math.round((ret.getTime() - dep.getTime()) / 86400000);
    if (nights < 1) {
      throw new AppError("VALIDATION", "Return date must be at least one day after departure.", { field: "returnDate" });
    }
  }
  return { departureDate, returnDate };
}

/**
 * Authoritative quote calculation. Client-side values are never trusted:
 * package prices, options, dates, capacity and the exchange rate all come from the database.
 */
export async function calculateQuote(
  input: QuoteInput,
  options?: { allowUnpublished?: boolean },
): Promise<QuoteResult> {
  try {
    const db = await getDb();
    const settings = await getCurrencySettings();

    if (!input.packageId) {
      if (!input.destinationId) {
        return { ok: false, error: "Choose a destination to continue.", field: "destinationId" };
      }
      const destRows = await db
        .select()
        .from(destinations)
        .where(eq(destinations.id, input.destinationId))
        .limit(1);
      const destination = destRows[0];
      if (!destination || (!options?.allowUnpublished && destination.status !== "published")) {
        return { ok: false, error: "That destination is not available for requests.", field: "destinationId" };
      }
      const dates = await validateTripDates({
        departureDate: input.departureDate,
        returnDate: input.returnDate,
        dateFlexible: input.dateFlexible,
      });
      const pricing = buildCustomPricingSnapshot({
        destination: { name: destination.name, slug: destination.slug },
        currency: input.currency,
        adults: input.adults,
        children: input.children,
        infants: input.infants,
        departureDate: dates.departureDate,
        returnDate: dates.returnDate,
        dateFlexible: input.dateFlexible,
        settings,
      });
      return { ok: true, pricing };
    }

    const { pkg, destination } = await getPackageQuoteData(input.packageId);
    if (!options?.allowUnpublished && (pkg.status !== "published" || destination.status !== "published")) {
      return { ok: false, error: "That travel package is not currently available.", field: "packageId" };
    }

    const travellersTotal = input.adults + input.children + input.infants;
    if (travellersTotal > pkg.maxTravellers) {
      return {
        ok: false,
        error: `This trip accepts up to ${pkg.maxTravellers} travellers.`,
        field: "travellers",
      };
    }
    if (travellersTotal < pkg.minTravellers) {
      return {
        ok: false,
        error: `This trip requires at least ${pkg.minTravellers} traveller${pkg.minTravellers === 1 ? "" : "s"}.`,
        field: "travellers",
      };
    }

    let departureDate: string | null = null;
    let returnDate: string | null = null;
    let dateFlexible = input.dateFlexible;
    let departureId: string | null = null;

    if (input.departureId) {
      const depRows = await db
        .select()
        .from(packageDepartures)
        .where(and(eq(packageDepartures.id, input.departureId), eq(packageDepartures.packageId, pkg.id)))
        .limit(1);
      const departure = depRows[0];
      if (!departure) {
        return { ok: false, error: "That scheduled departure is not available for this trip.", field: "departureId" };
      }
      if (departure.status !== "available") {
        return { ok: false, error: "That departure date is temporarily unavailable.", field: "departureId" };
      }
      if (departure.departureDate < todayISO()) {
        return { ok: false, error: "That departure date has already passed. Choose a later date.", field: "departureId" };
      }
      const taken = await getDepartureSeatsTaken(departure.id);
      if (taken + travellersTotal > departure.capacity) {
        const remaining = Math.max(0, departure.capacity - taken);
        return {
          ok: false,
          error:
            remaining === 0
              ? "That departure is fully requested. Choose another date or ask for a custom date."
              : `Only ${remaining} place${remaining === 1 ? "" : "s"} remain on that departure.`,
          field: "departureId",
        };
      }
      departureId = departure.id;
      departureDate = departure.departureDate;
      returnDate = departure.returnDate;
      dateFlexible = false;
    } else {
      if (!pkg.allowCustomDates && !input.dateFlexible) {
        return {
          ok: false,
          error: "Choose one of the scheduled departures for this trip.",
          field: "departureId",
        };
      }
      if (!pkg.allowCustomDates) {
        return {
          ok: false,
          error: "This trip runs on scheduled dates only. Choose a departure.",
          field: "departureId",
        };
      }
      const dates = await validateTripDates({
        departureDate: input.departureDate,
        returnDate: input.returnDate,
        dateFlexible: input.dateFlexible,
        durationDays: pkg.durationDays,
      });
      departureDate = dates.departureDate;
      returnDate = dates.returnDate;
    }

    const pricingRows = await db.select().from(packagePricing).where(eq(packagePricing.packageId, pkg.id));
    const optionRows = await db.select().from(packageOptions).where(eq(packageOptions.packageId, pkg.id));

    const engineOptions: PricingOptionInput[] = optionRows.map((option) => ({
      id: option.id,
      name: option.name,
      category: option.category,
      price: option.price,
      currency: option.currency,
      pricingUnit: option.pricingUnit,
      isActive: option.isActive,
      sortOrder: option.sortOrder,
    }));

    const pricing = calculatePricing({
      pkg: {
        id: pkg.id,
        name: pkg.name,
        slug: pkg.slug,
        durationDays: pkg.durationDays,
        durationNights: pkg.durationNights,
        minTravellers: pkg.minTravellers,
        maxTravellers: pkg.maxTravellers,
        pricing: pricingRows.map((row) => ({
          currency: row.currency,
          pricePerPerson: row.pricePerPerson,
          childPricePerPerson: row.childPricePerPerson,
          infantPricePerPerson: row.infantPricePerPerson,
          isActive: row.isActive,
        })),
        options: engineOptions,
      },
      destination: { name: destination.name, slug: destination.slug },
      currency: input.currency,
      adults: input.adults,
      children: input.children,
      infants: input.infants,
      selectedOptionIds: input.selectedOptionIds,
      departureDate,
      returnDate,
      dateFlexible,
      departureId,
      settings,
    });

    return { ok: true, pricing };
  } catch (error) {
    if (error instanceof PricingError) {
      return { ok: false, error: error.message, field: error.field };
    }
    if (error instanceof AppError) {
      return { ok: false, error: error.message, field: error.field };
    }
    throw error;
  }
}

export type CreateBookingOptions = {
  source: "online" | "manual";
  actor?: AuthUser | null;
  customerUserId?: string | null;
  initialStatus?: "draft" | "pending_review";
  assignedTo?: string | null;
};

export async function createBookingRequest(
  input: BookingRequestInput,
  options: CreateBookingOptions,
) {
  const db = await getDb();
  const quote = await calculateQuote(
    {
      packageId: input.packageId ?? null,
      destinationId: input.destinationId,
      departureId: input.departureId ?? null,
      currency: input.currency,
      departureDate: input.departureDate ?? "",
      returnDate: input.returnDate ?? "",
      dateFlexible: input.dateFlexible,
      adults: input.adults,
      children: input.children,
      infants: input.infants,
      selectedOptionIds: input.selectedOptionIds,
    },
    { allowUnpublished: options.source === "manual" },
  );
  if (!quote.ok) {
    throw new AppError("VALIDATION", quote.error, { field: quote.field });
  }
  const pricing = quote.pricing;

  let packageId: string | null = null;
  let destinationId: string;
  if (input.packageId) {
    const { pkg, destination } = await getPackageQuoteData(input.packageId);
    packageId = pkg.id;
    destinationId = destination.id;
  } else {
    destinationId = input.destinationId;
  }

  const email = input.leadEmail.toLowerCase();
  let customerUserId: string | null = options.customerUserId ?? null;
  if (!customerUserId) {
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    customerUserId = existing[0]?.id ?? null;
  }

  const initialStatus: BookingStatus =
    options.source === "online" ? "pending_review" : (options.initialStatus ?? "draft");

  const snapshot: BookingSnapshot = {
    ...pricing,
    leadName: input.leadName,
    leadEmail: email,
    leadPhone: input.leadPhone,
    country: input.country,
    specialRequests: input.specialRequests ?? "",
    emergencyContactName: input.emergencyContactName || undefined,
    emergencyContactPhone: input.emergencyContactPhone || undefined,
    source: options.source,
  };

  const reference = generateReference();

  const booking = await db.transaction(async (tx) => {
    const insertedRows = await tx
      .insert(bookings)
      .values({
        reference,
        userId: customerUserId,
        source: options.source,
        status: initialStatus,
        packageId,
        destinationId,
        departureId: pricing.departureId,
        leadName: input.leadName,
        leadEmail: email,
        leadPhone: input.leadPhone,
        country: input.country,
        emergencyContactName: input.emergencyContactName || null,
        emergencyContactPhone: input.emergencyContactPhone || null,
        departureDate: pricing.departureDate,
        returnDate: pricing.returnDate,
        dateFlexible: pricing.dateFlexible,
        adults: input.adults,
        children: input.children,
        infants: input.infants,
        currency: pricing.currency,
        baseCurrency: pricing.baseCurrency,
        exchangeRate: pricing.exchangeRate,
        baseSubtotal: pricing.baseSubtotal,
        baseOptionsTotal: pricing.baseOptionsTotal,
        baseTotal: pricing.baseTotal,
        subtotal: pricing.subtotal,
        optionsTotal: pricing.optionsTotal,
        total: pricing.total,
        isCustomQuote: pricing.isCustomQuote,
        specialRequests: input.specialRequests || null,
        snapshot,
        assignedTo: options.assignedTo ?? null,
        createdBy: options.actor?.id ?? customerUserId,
      })
      .returning();
    const created = insertedRows[0];

    const travellerRows: Array<{ travellerType: string; label: string; isLead: boolean }> = [];
    for (let i = 0; i < input.adults; i += 1) {
      travellerRows.push({
        travellerType: "adult",
        label: i === 0 ? `${input.leadName} (lead adult)` : `Adult ${i + 1}`,
        isLead: i === 0,
      });
    }
    for (let i = 0; i < input.children; i += 1) {
      travellerRows.push({ travellerType: "child", label: `Child ${i + 1}`, isLead: false });
    }
    for (let i = 0; i < input.infants; i += 1) {
      travellerRows.push({ travellerType: "infant", label: `Infant ${i + 1}`, isLead: false });
    }
    if (travellerRows.length) {
      await tx.insert(bookingTravellers).values(
        travellerRows.map((row) => ({ ...row, bookingId: created.id })),
      );
    }

    if (pricing.selectedOptions.length) {
      await tx.insert(bookingSelectedOptions).values(
        pricing.selectedOptions.map((option) => ({
          bookingId: created.id,
          optionId: option.optionId,
          optionName: option.name,
          optionCategory: option.category,
          pricingUnit: option.pricingUnit,
          unitPrice: option.unitPrice,
          currency: option.currency,
          quantity: option.quantity,
          lineTotal: option.lineTotal,
        })),
      );
    }

    await tx.insert(bookingStatusHistory).values({
      bookingId: created.id,
      fromStatus: null,
      toStatus: initialStatus,
      changedBy: options.actor?.id ?? null,
      note:
        options.source === "online"
          ? "Booking request submitted online. Awaiting review by the travel team."
          : "Booking created manually by staff.",
    });

    return created;
  });

  const appUrl = getAppUrl();
  const customerUrl = customerUserId
    ? `${appUrl}/dashboard/bookings/${booking.id}`
    : `${appUrl}/booking/confirmation/${booking.reference}`;
  const summary = `${pricing.packageName} · ${pricing.destinationName}`;

  if (options.source === "online") {
    if (customerUserId) {
      await createNotification({
        userId: customerUserId,
        type: "booking_received",
        title: "Trip request received",
        body: `We received your request ${booking.reference} for ${summary}. Our team will review it and send a quotation.`,
        link: `/dashboard/bookings/${booking.id}`,
      });
    }
    await sendEmail({
      to: email,
      template: "booking_received",
      userId: customerUserId,
      data: {
        name: input.leadName,
        reference: booking.reference,
        packageName: summary,
        url: customerUrl,
      },
    });
    await notifyStaff({
      permission: PERMISSIONS.BOOKINGS_VIEW,
      type: "new_booking_request",
      title: "New booking request",
      body: `${input.leadName} requested ${summary} (${booking.reference}).`,
      link: `/admin/bookings/${booking.id}`,
    });
  } else if (customerUserId) {
    await createNotification({
      userId: customerUserId,
      type: "booking_created",
      title: "A booking was created for you",
      body: `Our team created booking ${booking.reference} for ${summary}. Current status: ${BOOKING_STATUS_LABELS[initialStatus]}.`,
      link: `/dashboard/bookings/${booking.id}`,
    });
    await sendEmail({
      to: email,
      template: "manual_booking_created",
      userId: customerUserId,
      data: {
        name: input.leadName,
        reference: booking.reference,
        packageName: summary,
        status: BOOKING_STATUS_LABELS[initialStatus],
        url: customerUrl,
      },
    });
  }

  await writeAuditLog({
    actor: options.actor ?? null,
    action: options.source === "online" ? "booking.request_created" : "booking.manual_created",
    entityType: "booking",
    entityId: booking.id,
    description: `${options.source === "online" ? "Online booking request" : "Manual booking"} ${booking.reference} created for ${summary}.`,
    metadata: { reference: booking.reference, status: initialStatus, total: booking.total, currency: booking.currency },
  });

  return booking;
}

export async function updateBookingStatus(args: {
  bookingId: string;
  toStatus: BookingStatus;
  note?: string;
  actor: AuthUser;
}) {
  const db = await getDb();
  const existingRows = await db.select().from(bookings).where(eq(bookings.id, args.bookingId)).limit(1);
  const booking = existingRows[0];
  if (!booking) throw new AppError("NOT_FOUND", "Booking not found.");

  const fromStatus = booking.status;
  if (fromStatus === args.toStatus) {
    throw new AppError("CONFLICT", `This booking is already marked ${BOOKING_STATUS_LABELS[args.toStatus]}.`);
  }
  if (!canTransitionBooking(fromStatus, args.toStatus)) {
    throw new AppError(
      "CONFLICT",
      `Bookings cannot move directly from ${BOOKING_STATUS_LABELS[fromStatus]} to ${BOOKING_STATUS_LABELS[args.toStatus]}.`,
    );
  }
  if (args.toStatus === "quotation_sent") {
    throw new AppError("VALIDATION", "Send a quotation from the quotation panel to move a booking to Quotation Sent.");
  }

  const now = new Date();
  const updated = await db.transaction(async (tx) => {
    const rows = await tx
      .update(bookings)
      .set({
        status: args.toStatus,
        updatedAt: now,
        confirmedAt: args.toStatus === "confirmed" ? now : booking.confirmedAt,
        completedAt: args.toStatus === "completed" ? now : booking.completedAt,
        cancelledAt: args.toStatus === "cancelled" ? now : booking.cancelledAt,
      })
      .where(eq(bookings.id, booking.id))
      .returning();
    await tx.insert(bookingStatusHistory).values({
      bookingId: booking.id,
      fromStatus,
      toStatus: args.toStatus,
      changedBy: args.actor.id,
      note: args.note?.trim() || `Status changed to ${BOOKING_STATUS_LABELS[args.toStatus]}.`,
    });
    return rows[0];
  });

  const label = BOOKING_STATUS_LABELS[args.toStatus];
  const link = booking.userId ? `/dashboard/bookings/${booking.id}` : undefined;
  if (booking.userId) {
    await createNotification({
      userId: booking.userId,
      type: "booking_status_changed",
      title: `Booking ${booking.reference}: ${label}`,
      body: args.note?.trim() || `Your trip booking is now marked ${label}.`,
      link,
    });
  }
  await sendEmail({
    to: booking.leadEmail,
    template: "booking_status_changed",
    userId: booking.userId,
    data: {
      name: booking.leadName,
      reference: booking.reference,
      status: label,
      note: args.note?.trim() ?? "",
      url: link ? `${getAppUrl()}${link}` : `${getAppUrl()}/booking/confirmation/${booking.reference}`,
    },
  });

  await writeAuditLog({
    actor: args.actor,
    action: "booking.status_changed",
    entityType: "booking",
    entityId: booking.id,
    description: `Booking ${booking.reference}: ${BOOKING_STATUS_LABELS[fromStatus]} → ${label}.`,
    metadata: { from: fromStatus, to: args.toStatus, note: args.note ?? "" },
  });

  return updated;
}

export async function assignBooking(args: { bookingId: string; staffId: string | null; actor: AuthUser }) {
  const db = await getDb();
  const existing = await db.select().from(bookings).where(eq(bookings.id, args.bookingId)).limit(1);
  const booking = existing[0];
  if (!booking) throw new AppError("NOT_FOUND", "Booking not found.");

  let staffName: string | null = null;
  if (args.staffId) {
    const staffRows = await db
      .select({ user: users, roleName: roles.name })
      .from(users)
      .innerJoin(userRoles, eq(userRoles.userId, users.id))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(users.id, args.staffId));
    const staff = staffRows.find((row) => (STAFF_ROLE_NAMES as string[]).includes(row.roleName) && row.user.status === "active");
    if (!staff) throw new AppError("VALIDATION", "Choose an active staff member to assign.");
    staffName = staff.user.fullName;
  }
  await db.update(bookings).set({ assignedTo: args.staffId, updatedAt: new Date() }).where(eq(bookings.id, booking.id));
  await writeAuditLog({
    actor: args.actor,
    action: "booking.assigned",
    entityType: "booking",
    entityId: booking.id,
    description: staffName
      ? `Booking ${booking.reference} assigned to ${staffName}.`
      : `Booking ${booking.reference} unassigned.`,
  });
}

export async function addBookingNote(args: { bookingId: string; body: string; actor: AuthUser }) {
  const body = args.body.trim();
  if (body.length < 2) throw new AppError("VALIDATION", "Write a note first.");
  if (body.length > 4000) throw new AppError("VALIDATION", "Note is too long.");
  const db = await getDb();
  const existing = await db.select({ id: bookings.id, reference: bookings.reference }).from(bookings).where(eq(bookings.id, args.bookingId)).limit(1);
  if (!existing[0]) throw new AppError("NOT_FOUND", "Booking not found.");
  await db.insert(bookingNotes).values({ bookingId: args.bookingId, authorId: args.actor.id, body });
  await writeAuditLog({
    actor: args.actor,
    action: "booking.note_added",
    entityType: "booking",
    entityId: args.bookingId,
    description: `Internal note added to booking ${existing[0].reference}.`,
  });
}

export type QuotationAdjustmentInput = { description: string; amount: string };

export async function createAndSendQuotation(args: {
  bookingId: string;
  notes?: string;
  validUntil?: string;
  adjustments?: QuotationAdjustmentInput[];
  actor: AuthUser;
}) {
  const db = await getDb();
  const existingRows = await db.select().from(bookings).where(eq(bookings.id, args.bookingId)).limit(1);
  const booking = existingRows[0];
  if (!booking) throw new AppError("NOT_FOUND", "Booking not found.");

  const allowedFrom: BookingStatus[] = ["draft", "pending_review", "under_review", "quotation_sent", "awaiting_customer_response"];
  if (!allowedFrom.includes(booking.status)) {
    throw new AppError(
      "CONFLICT",
      "A quotation can only be sent while the booking is under review, awaiting a response, or already quoted.",
    );
  }

  let validUntil: string | null = null;
  if (args.validUntil) {
    if (!isISODate(args.validUntil)) throw new AppError("VALIDATION", "Enter a valid quotation expiry date.");
    if (args.validUntil < todayISO()) throw new AppError("VALIDATION", "Quotation expiry must be today or later.");
    validUntil = args.validUntil;
  }

  const snapshot = booking.snapshot;
  const baseItems: QuoteLineItem[] = Array.isArray(snapshot.lineItems) ? snapshot.lineItems : [];
  const adjustments: QuoteLineItem[] = [];
  let adjustmentsTotal = new Decimal(0);

  for (const [index, adjustment] of (args.adjustments ?? []).entries()) {
    const description = adjustment.description?.trim();
    if (!description) continue;
    let amount: Decimal;
    try {
      amount = new Decimal(adjustment.amount);
    } catch {
      throw new AppError("VALIDATION", "Adjustment amounts must be valid numbers.");
    }
    if (!amount.isFinite() || amount.abs().gt(1_000_000)) {
      throw new AppError("VALIDATION", "Adjustment amount is out of range.");
    }
    amount = amount.toDecimalPlaces(2);
    adjustmentsTotal = adjustmentsTotal.add(amount);
    adjustments.push({
      key: `adjustment:${index}`,
      label: description,
      description: "Quotation adjustment",
      quantity: 1,
      unitAmount: toMoneyString(amount),
      amount: toMoneyString(amount),
      kind: "adjustment",
    });
  }

  const lineItems = [...baseItems, ...adjustments];
  const subtotal = baseItems.reduce((sum, item) => sum.add(item.amount), new Decimal(0));
  const total = subtotal.add(adjustmentsTotal);
  if (total.lt(0)) throw new AppError("VALIDATION", "Quotation total cannot be negative.");
  if (!lineItems.length) {
    throw new AppError("VALIDATION", "Add at least one custom line to quote a custom trip.");
  }

  const now = new Date();
  const previousQuotations = await db
    .select({ version: quotations.version })
    .from(quotations)
    .where(eq(quotations.bookingId, booking.id))
    .orderBy(desc(quotations.version));
  const nextVersion = (previousQuotations[0]?.version ?? 0) + 1;

  const quotation = await db.transaction(async (tx) => {
    await tx
      .update(quotations)
      .set({ status: "superseded" })
      .where(and(eq(quotations.bookingId, booking.id), inArray(quotations.status, ["sent", "draft"])));

    const inserted = await tx
      .insert(quotations)
      .values({
        bookingId: booking.id,
        version: nextVersion,
        currency: booking.currency,
        exchangeRate: booking.exchangeRate,
        lineItems,
        subtotal: toMoneyString(subtotal),
        total: toMoneyString(total),
        notes: args.notes?.trim() || null,
        validUntil,
        status: "sent",
        createdBy: args.actor.id,
        sentAt: now,
      })
      .returning();

    await tx
      .update(bookings)
      .set({ status: "quotation_sent", updatedAt: now })
      .where(eq(bookings.id, booking.id));

    await tx.insert(bookingStatusHistory).values({
      bookingId: booking.id,
      fromStatus: booking.status,
      toStatus: "quotation_sent",
      changedBy: args.actor.id,
      note: `Quotation v${nextVersion} sent to customer. Total ${booking.currency} ${toMoneyString(total)}.`,
    });

    return inserted[0];
  });

  const appUrl = getAppUrl();
  const link = booking.userId ? `/dashboard/bookings/${booking.id}` : null;
  if (booking.userId) {
    await createNotification({
      userId: booking.userId,
      type: "quotation_sent",
      title: `Quotation ready for ${booking.reference}`,
      body: `We sent quotation v${nextVersion} for ${formatMoney(toMoneyString(total), booking.currency)}. Review it and accept or request changes.`,
      link,
    });
  }
  const emailResult = await sendEmail({
    to: booking.leadEmail,
    template: "quotation_sent",
    userId: booking.userId,
    data: {
      name: booking.leadName,
      reference: booking.reference,
      total: formatMoney(toMoneyString(total), booking.currency),
      url: link ? `${appUrl}${link}` : `${appUrl}/booking/confirmation/${booking.reference}`,
    },
  });

  await writeAuditLog({
    actor: args.actor,
    action: "quotation.sent",
    entityType: "booking",
    entityId: booking.id,
    description: `Quotation v${nextVersion} sent for booking ${booking.reference} (${booking.currency} ${toMoneyString(total)}).`,
    metadata: {
      quotationId: quotation.id,
      version: nextVersion,
      total: toMoneyString(total),
      currency: booking.currency,
      emailStatus: emailResult.status,
    },
  });

  return { quotation, emailStatus: emailResult.status, hasCustomerAccount: Boolean(booking.userId) };
}

export async function respondToQuotation(args: {
  quotationId: string;
  response: "accept" | "changes";
  message?: string;
  actor: AuthUser;
}) {
  const db = await getDb();
  const rows = await db.select().from(quotations).where(eq(quotations.id, args.quotationId)).limit(1);
  const quotation = rows[0];
  if (!quotation) throw new AppError("NOT_FOUND", "Quotation not found.");
  const bookingRows = await db.select().from(bookings).where(eq(bookings.id, quotation.bookingId)).limit(1);
  const booking = bookingRows[0];
  if (!booking) throw new AppError("NOT_FOUND", "Booking not found.");
  if (booking.userId !== args.actor.id) throw new AppError("FORBIDDEN", "You can only respond to your own quotations.");
  if (quotation.status !== "sent") throw new AppError("CONFLICT", "This quotation is no longer awaiting your response.");
  if (!["quotation_sent", "awaiting_customer_response"].includes(booking.status)) {
    throw new AppError("CONFLICT", "This booking is not currently awaiting a quotation response.");
  }

  const message = args.message?.trim().slice(0, 1500) ?? "";
  const note =
    args.response === "accept"
      ? `Customer accepted quotation v${quotation.version}.`
      : `Customer requested changes to quotation v${quotation.version}.${message ? ` Message: ${message}` : ""}`;

  await db.transaction(async (tx) => {
    await tx
      .update(quotations)
      .set({ status: args.response === "accept" ? "accepted" : "declined" })
      .where(eq(quotations.id, quotation.id));
    await tx
      .update(bookings)
      .set({ status: "awaiting_customer_response", updatedAt: new Date() })
      .where(eq(bookings.id, booking.id));
    await tx.insert(bookingStatusHistory).values({
      bookingId: booking.id,
      fromStatus: booking.status,
      toStatus: "awaiting_customer_response",
      changedBy: args.actor.id,
      note,
    });
  });

  await notifyStaff({
    permission: PERMISSIONS.BOOKINGS_MANAGE,
    type: "quotation_response",
    title: args.response === "accept" ? "Customer accepted quotation" : "Customer requested quotation changes",
    body: `${booking.leadName} (${booking.reference}) ${args.response === "accept" ? "accepted" : "asked for changes to"} quotation v${quotation.version}.${message ? ` "${message}"` : ""}`,
    link: `/admin/bookings/${booking.id}`,
  });

  await writeAuditLog({
    actor: args.actor,
    action: args.response === "accept" ? "quotation.accepted" : "quotation.changes_requested",
    entityType: "booking",
    entityId: booking.id,
    description: note,
    metadata: { quotationId: quotation.id, version: quotation.version, message },
  });
}

export async function addBookingDocument(args: {
  bookingId: string;
  file: File;
  name?: string;
  kind?: string;
  visibleToCustomer?: boolean;
  actor: AuthUser;
}) {
  const db = await getDb();
  const existing = await db.select({ id: bookings.id, reference: bookings.reference }).from(bookings).where(eq(bookings.id, args.bookingId)).limit(1);
  if (!existing[0]) throw new AppError("NOT_FOUND", "Booking not found.");
  const stored = await uploadFile(args.file, `bookings/${args.bookingId}`, "document");
  const allowedKinds = ["quotation", "confirmed_trip", "traveller_info", "ticket", "other"];
  const kind = args.kind && allowedKinds.includes(args.kind) ? args.kind : "other";
  const fallbackName = args.file.name?.slice(0, 180) || "Booking document";
  const inserted = await db
    .insert(bookingDocuments)
    .values({
      bookingId: args.bookingId,
      uploadedBy: args.actor.id,
      name: args.name?.trim().slice(0, 190) || fallbackName,
      url: stored.url,
      mimeType: stored.mimeType,
      size: stored.size,
      kind,
      visibleToCustomer: args.visibleToCustomer !== false,
    })
    .returning();
  await writeAuditLog({
    actor: args.actor,
    action: "booking.document_uploaded",
    entityType: "booking",
    entityId: args.bookingId,
    description: `Document "${inserted[0].name}" uploaded to booking ${existing[0].reference}.`,
  });
  return inserted[0];
}

export async function getBookingTimeline(bookingId: string) {
  const db = await getDb();
  const [history, notes, docs, quotes] = await Promise.all([
    db.select().from(bookingStatusHistory).where(eq(bookingStatusHistory.bookingId, bookingId)).orderBy(desc(bookingStatusHistory.createdAt)),
    db.select().from(bookingNotes).where(eq(bookingNotes.bookingId, bookingId)).orderBy(desc(bookingNotes.createdAt)),
    db.select().from(bookingDocuments).where(eq(bookingDocuments.bookingId, bookingId)).orderBy(desc(bookingDocuments.createdAt)),
    db.select().from(quotations).where(eq(quotations.bookingId, bookingId)).orderBy(desc(quotations.version)),
  ]);
  return { history, notes, docs, quotes };
}

/** Simple analytics helpers used by reports and dashboard. */
export async function getBookingStatusCounts() {
  const db = await getDb();
  const rows = await db
    .select({ status: bookings.status, count: sql<number>`count(*)::int` })
    .from(bookings)
    .where(sql`${bookings.archivedAt} is null`)
    .groupBy(bookings.status);
  return Object.fromEntries(rows.map((row) => [row.status, Number(row.count)])) as Partial<Record<BookingStatus, number>>;
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const db = await getDb();
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(notificationsTable)
    .where(and(eq(notificationsTable.userId, userId), sql`${notificationsTable.readAt} is null`));
  return Number(rows[0]?.count ?? 0);
}

export function seatSummary(adults: number, children: number, infants: number): string {
  const parts = [
    pluralize(adults, "adult"),
    ...(children ? [pluralize(children, "child", "children")] : []),
    ...(infants ? [pluralize(infants, "infant")] : []),
  ];
  return parts.join(", ");
}
