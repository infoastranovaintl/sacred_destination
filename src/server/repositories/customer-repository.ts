import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import {
  bookingDocuments,
  bookings,
  bookingSelectedOptions,
  bookingStatusHistory,
  bookingTravellers,
  destinations,
  media,
  notifications,
  packages,
  quotations,
  reviews,
  savedDestinations,
  savedPackages,
  supportMessages,
  supportTickets,
  userProfiles,
  users,
} from "@/db/schema";

const packageCover = alias(media, "customer_package_cover");

export async function getCustomerBookings(userId: string) {
  const db = await getDb();
  return db
    .select({
      booking: bookings,
      packageName: packages.name,
      packageSlug: packages.slug,
      packageCoverUrl: packageCover.url,
      packageCoverAlt: packageCover.altText,
      destinationName: destinations.name,
      destinationCountry: destinations.country,
      destinationSlug: destinations.slug,
    })
    .from(bookings)
    .leftJoin(packages, eq(packages.id, bookings.packageId))
    .leftJoin(packageCover, eq(packageCover.id, packages.coverMediaId))
    .leftJoin(destinations, eq(destinations.id, bookings.destinationId))
    .where(and(eq(bookings.userId, userId), isNull(bookings.archivedAt)))
    .orderBy(desc(bookings.createdAt));
}

export type CustomerBookingRow = Awaited<ReturnType<typeof getCustomerBookings>>[number];

export async function getCustomerBookingDetail(userId: string, bookingId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      booking: bookings,
      packageName: packages.name,
      packageSlug: packages.slug,
      packageDurationDays: packages.durationDays,
      packageCoverUrl: packageCover.url,
      packageCoverAlt: packageCover.altText,
      destinationName: destinations.name,
      destinationCountry: destinations.country,
      destinationSlug: destinations.slug,
    })
    .from(bookings)
    .leftJoin(packages, eq(packages.id, bookings.packageId))
    .leftJoin(packageCover, eq(packageCover.id, packages.coverMediaId))
    .leftJoin(destinations, eq(destinations.id, bookings.destinationId))
    .where(and(eq(bookings.id, bookingId), eq(bookings.userId, userId)))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const [travellers, selectedOptions, history, docs, quotes, assignedRows] = await Promise.all([
    db.select().from(bookingTravellers).where(eq(bookingTravellers.bookingId, bookingId)).orderBy(asc(bookingTravellers.createdAt)),
    db.select().from(bookingSelectedOptions).where(eq(bookingSelectedOptions.bookingId, bookingId)),
    db
      .select({
        history: bookingStatusHistory,
        changedByName: users.fullName,
      })
      .from(bookingStatusHistory)
      .leftJoin(users, eq(users.id, bookingStatusHistory.changedBy))
      .where(eq(bookingStatusHistory.bookingId, bookingId))
      .orderBy(desc(bookingStatusHistory.createdAt)),
    db
      .select()
      .from(bookingDocuments)
      .where(and(eq(bookingDocuments.bookingId, bookingId), eq(bookingDocuments.visibleToCustomer, true)))
      .orderBy(desc(bookingDocuments.createdAt)),
    db.select().from(quotations).where(eq(quotations.bookingId, bookingId)).orderBy(desc(quotations.version)),
    row.booking.assignedTo
      ? db.select({ fullName: users.fullName }).from(users).where(eq(users.id, row.booking.assignedTo)).limit(1)
      : Promise.resolve([]),
  ]);

  return {
    ...row,
    travellers,
    selectedOptions,
    history,
    docs,
    quotes,
    specialistName: assignedRows[0]?.fullName ?? null,
  };
}

export type CustomerBookingDetail = NonNullable<Awaited<ReturnType<typeof getCustomerBookingDetail>>>;

export async function getCustomerSavedIds(userId: string) {
  const db = await getDb();
  const [destRows, pkgRows] = await Promise.all([
    db.select({ destinationId: savedDestinations.destinationId }).from(savedDestinations).where(eq(savedDestinations.userId, userId)),
    db.select({ packageId: savedPackages.packageId }).from(savedPackages).where(eq(savedPackages.userId, userId)),
  ]);
  return {
    destinationIds: new Set(destRows.map((row) => row.destinationId)),
    packageIds: new Set(pkgRows.map((row) => row.packageId)),
  };
}

export async function getCustomerDocuments(userId: string) {
  const db = await getDb();
  return db
    .select({
      document: bookingDocuments,
      bookingReference: bookings.reference,
      bookingId: bookings.id,
    })
    .from(bookingDocuments)
    .innerJoin(bookings, eq(bookings.id, bookingDocuments.bookingId))
    .where(and(eq(bookings.userId, userId), eq(bookingDocuments.visibleToCustomer, true), isNull(bookings.archivedAt)))
    .orderBy(desc(bookingDocuments.createdAt));
}

export async function getCustomerNotifications(userId: string, limit = 50) {
  const db = await getDb();
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function getCustomerReviews(userId: string) {
  const db = await getDb();
  return db
    .select({
      review: reviews,
      packageName: packages.name,
      packageSlug: packages.slug,
      destinationName: destinations.name,
    })
    .from(reviews)
    .leftJoin(packages, eq(packages.id, reviews.packageId))
    .leftJoin(destinations, eq(destinations.id, reviews.destinationId))
    .where(eq(reviews.userId, userId))
    .orderBy(desc(reviews.createdAt));
}

export async function getEligibleReviewBookings(userId: string) {
  const db = await getDb();
  return db
    .select({
      booking: bookings,
      packageName: packages.name,
      destinationName: destinations.name,
    })
    .from(bookings)
    .leftJoin(reviews, eq(reviews.bookingId, bookings.id))
    .leftJoin(packages, eq(packages.id, bookings.packageId))
    .leftJoin(destinations, eq(destinations.id, bookings.destinationId))
    .where(and(eq(bookings.userId, userId), eq(bookings.status, "completed"), isNull(reviews.id), isNull(bookings.archivedAt)))
    .orderBy(desc(bookings.completedAt));
}

export async function getCustomerSupportTickets(userId: string) {
  const db = await getDb();
  return db
    .select({
      ticket: supportTickets,
      bookingReference: bookings.reference,
    })
    .from(supportTickets)
    .leftJoin(bookings, eq(bookings.id, supportTickets.bookingId))
    .where(eq(supportTickets.userId, userId))
    .orderBy(desc(supportTickets.updatedAt));
}

export async function getCustomerSupportTicket(userId: string, ticketId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      ticket: supportTickets,
      bookingReference: bookings.reference,
      assignedName: users.fullName,
    })
    .from(supportTickets)
    .leftJoin(bookings, eq(bookings.id, supportTickets.bookingId))
    .leftJoin(users, eq(users.id, supportTickets.assignedTo))
    .where(and(eq(supportTickets.id, ticketId), eq(supportTickets.userId, userId)))
    .limit(1);
  const ticketRow = rows[0];
  if (!ticketRow) return null;
  const messages = await db
    .select()
    .from(supportMessages)
    .where(and(eq(supportMessages.ticketId, ticketId), eq(supportMessages.isInternal, false)))
    .orderBy(asc(supportMessages.createdAt));
  return { ...ticketRow, messages };
}

export async function getCustomerProfile(userId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      user: {
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        phone: users.phone,
        country: users.country,
        avatarUrl: users.avatarUrl,
        emailVerifiedAt: users.emailVerifiedAt,
        createdAt: users.createdAt,
      },
      profile: userProfiles,
    })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  return rows[0] ?? null;
}
