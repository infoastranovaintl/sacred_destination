import { and, asc, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import {
  auditLogs,
  blogCategories,
  blogPostTags,
  blogPosts,
  blogTags,
  bookingDocuments,
  bookings,
  bookingNotes,
  bookingSelectedOptions,
  bookingStatusHistory,
  bookingTravellers,
  currencySettings,
  destinations,
  destinationCategories,
  destinationGalleries,
  emailDeliveries,
  enquiries,
  enquiryNotes,
  homepageSections,
  media,
  packageCategories,
  packageDepartures,
  packageExclusions,
  packageImages,
  packageInclusions,
  packageItineraries,
  packageOptions,
  packagePricing,
  packages,
  pages as pagesTable,
  permissions,
  quotations,
  reviews,
  rolePermissions,
  roles,
  siteSettings,
  supportMessages,
  supportTickets,
  testimonials,
  userProfiles,
  userRoles,
  users,
} from "@/db/schema";
import { STAFF_ROLE_NAMES } from "@/lib/permissions";

const PACKAGE_FALLBACK_IMAGE = "/images/seed/hero.jpg";

/* ────────────────────────────── overview ────────────────────────────── */

export type AdminBookingListRow = {
  id: string;
  reference: string;
  status: typeof bookings.$inferSelect.status;
  source: typeof bookings.$inferSelect.source;
  leadName: string;
  leadEmail: string;
  currency: string;
  total: string;
  adults: number;
  children: number;
  infants: number;
  departureDate: string | null;
  returnDate: string | null;
  dateFlexible: boolean;
  createdAt: Date;
  updatedAt: Date;
  packageName: string | null;
  destinationName: string | null;
  assignedName: string | null;
};

async function fetchBookingList(where: SQL | undefined, limit: number, offset = 0): Promise<AdminBookingListRow[]> {
  const db = await getDb();
  return db
    .select({
      id: bookings.id,
      reference: bookings.reference,
      status: bookings.status,
      source: bookings.source,
      leadName: bookings.leadName,
      leadEmail: bookings.leadEmail,
      currency: bookings.currency,
      total: bookings.total,
      adults: bookings.adults,
      children: bookings.children,
      infants: bookings.infants,
      departureDate: bookings.departureDate,
      returnDate: bookings.returnDate,
      dateFlexible: bookings.dateFlexible,
      createdAt: bookings.createdAt,
      updatedAt: bookings.updatedAt,
      packageName: packages.name,
      destinationName: destinations.name,
      assignedName: sql<string | null>`(select full_name from users where users.id = ${bookings.assignedTo})`,
    })
    .from(bookings)
    .leftJoin(packages, eq(packages.id, bookings.packageId))
    .leftJoin(destinations, eq(destinations.id, bookings.destinationId))
    .where(where)
    .orderBy(desc(bookings.createdAt))
    .limit(limit)
    .offset(offset);
}

export async function getAdminOverview() {
  const db = await getDb();
  const [statusRows, valueRows, recent, recentAudit, reviewCount, enquiryCount, supportCount, destCount, pkgCount, userCount, verifiedCount] =
    await Promise.all([
      db
        .select({ status: bookings.status, count: sql<number>`count(*)::int` })
        .from(bookings)
        .where(isNull(bookings.archivedAt))
        .groupBy(bookings.status),
      db
        .select({ currency: bookings.currency, total: sql<string>`sum(${bookings.total})::text` })
        .from(bookings)
        .where(and(isNull(bookings.archivedAt), inArray(bookings.status, ["confirmed", "in_preparation", "completed"])))
        .groupBy(bookings.currency),
      fetchBookingList(isNull(bookings.archivedAt), 8),
      db
        .select({ id: auditLogs.id, action: auditLogs.action, description: auditLogs.description, actorEmail: auditLogs.actorEmail, createdAt: auditLogs.createdAt })
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(6),
      db.select({ count: sql<number>`count(*)::int` }).from(reviews).where(eq(reviews.status, "pending")),
      db.select({ count: sql<number>`count(*)::int` }).from(enquiries).where(inArray(enquiries.status, ["new", "in_progress"])),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(supportTickets)
        .where(inArray(supportTickets.status, ["open", "in_progress", "waiting_customer"])),
      db.select({ count: sql<number>`count(*)::int` }).from(destinations).where(eq(destinations.status, "published")),
      db.select({ count: sql<number>`count(*)::int` }).from(packages).where(eq(packages.status, "published")),
      db.select({ count: sql<number>`count(*)::int` }).from(users),
      db.select({ count: sql<number>`count(*)::int` }).from(users).where(eq(users.status, "active")),
    ]);

  const statusCounts: Record<string, number> = {};
  for (const row of statusRows) statusCounts[row.status] = Number(row.count);

  const attention = await db
    .select({
      id: bookings.id,
      reference: bookings.reference,
      status: bookings.status,
      leadName: bookings.leadName,
      total: bookings.total,
      currency: bookings.currency,
      createdAt: bookings.createdAt,
      assignedName: sql<string | null>`(select full_name from users where users.id = ${bookings.assignedTo})`,
    })
    .from(bookings)
    .where(and(isNull(bookings.archivedAt), inArray(bookings.status, ["pending_review", "under_review", "awaiting_customer_response"])))
    .orderBy(asc(bookings.updatedAt))
    .limit(6);

  const totalBookings = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);

  return {
    statusCounts,
    totalBookings,
    confirmedValue: valueRows.map((row) => ({ currency: row.currency, total: row.total ?? "0" })),
    recentBookings: recent,
    attention,
    recentAudit,
    pendingReviews: Number(reviewCount[0]?.count ?? 0),
    activeEnquiries: Number(enquiryCount[0]?.count ?? 0),
    activeSupport: Number(supportCount[0]?.count ?? 0),
    publishedDestinations: Number(destCount[0]?.count ?? 0),
    publishedPackages: Number(pkgCount[0]?.count ?? 0),
    totalUsers: Number(userCount[0]?.count ?? 0),
    activeUsers: Number(verifiedCount[0]?.count ?? 0),
  };
}

export type AdminOverview = Awaited<ReturnType<typeof getAdminOverview>>;

/* ────────────────────────────── bookings ────────────────────────────── */

export async function listAdminBookings(filters: { q?: string; status?: string; source?: string; page?: number; perPage?: number }) {
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(50, Math.max(1, filters.perPage ?? 15));
  const conditions: SQL[] = [isNull(bookings.archivedAt)];
  if (filters.status) conditions.push(sql`${bookings.status}::text = ${filters.status}`);
  if (filters.source === "online" || filters.source === "manual") conditions.push(eq(bookings.source, filters.source));
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(bookings.reference, pattern), ilike(bookings.leadName, pattern), ilike(bookings.leadEmail, pattern)) as SQL);
  }
  const where = and(...conditions);
  const [countRows, items] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(bookings).where(where),
    fetchBookingList(where, perPage, (page - 1) * perPage),
  ]);
  const total = Number(countRows[0]?.count ?? 0);
  return { items, total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getAdminBookingDetail(bookingId: string) {
  const db = await getDb();
  const rows = await db
    .select({
      booking: bookings,
      packageName: packages.name,
      packageSlug: packages.slug,
      destinationName: destinations.name,
      destinationSlug: destinations.slug,
      customerEmail: users.email,
      customerStatus: users.status,
      customerName: users.fullName,
    })
    .from(bookings)
    .leftJoin(packages, eq(packages.id, bookings.packageId))
    .leftJoin(destinations, eq(destinations.id, bookings.destinationId))
    .leftJoin(users, eq(users.id, bookings.userId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  const row = rows[0];
  if (!row) return null;

  const [travellers, selectedOptions, history, notes, docs, quotes, assignedRows] = await Promise.all([
    db.select().from(bookingTravellers).where(eq(bookingTravellers.bookingId, bookingId)).orderBy(asc(bookingTravellers.createdAt)),
    db.select().from(bookingSelectedOptions).where(eq(bookingSelectedOptions.bookingId, bookingId)),
    db
      .select({ entry: bookingStatusHistory, changedByName: users.fullName })
      .from(bookingStatusHistory)
      .leftJoin(users, eq(users.id, bookingStatusHistory.changedBy))
      .where(eq(bookingStatusHistory.bookingId, bookingId))
      .orderBy(desc(bookingStatusHistory.createdAt)),
    db
      .select({ note: bookingNotes, authorName: users.fullName })
      .from(bookingNotes)
      .leftJoin(users, eq(users.id, bookingNotes.authorId))
      .where(eq(bookingNotes.bookingId, bookingId))
      .orderBy(desc(bookingNotes.createdAt)),
    db
      .select({ doc: bookingDocuments, uploaderName: users.fullName })
      .from(bookingDocuments)
      .leftJoin(users, eq(users.id, bookingDocuments.uploadedBy))
      .where(eq(bookingDocuments.bookingId, bookingId))
      .orderBy(desc(bookingDocuments.createdAt)),
    db
      .select({ quote: quotations, createdByName: users.fullName })
      .from(quotations)
      .leftJoin(users, eq(users.id, quotations.createdBy))
      .where(eq(quotations.bookingId, bookingId))
      .orderBy(desc(quotations.version)),
    row.booking.assignedTo
      ? db.select({ fullName: users.fullName }).from(users).where(eq(users.id, row.booking.assignedTo)).limit(1)
      : Promise.resolve([]),
  ]);

  return {
    ...row,
    travellers,
    selectedOptions,
    history,
    notes,
    docs,
    quotes,
    assignedName: assignedRows[0]?.fullName ?? null,
  };
}

export type AdminBookingDetail = NonNullable<Awaited<ReturnType<typeof getAdminBookingDetail>>>;

export async function listStaff() {
  const db = await getDb();
  const rows = await db
    .select({ id: users.id, fullName: users.fullName, email: users.email, roleName: roles.name })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(and(eq(users.status, "active"), inArray(roles.name, STAFF_ROLE_NAMES as string[])))
    .orderBy(asc(users.fullName));
  const seen = new Set<string>();
  return rows.filter((row) => (seen.has(row.id) ? false : (seen.add(row.id), true)));
}

/* ────────────────────────────── destinations & packages ────────────────────────────── */

export async function listAdminDestinations(filters: { q?: string; status?: string } = {}) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(destinations.name, pattern), ilike(destinations.country, pattern)) as SQL);
  }
  if (filters.status) conditions.push(sql`${destinations.status}::text = ${filters.status}`);
  const rows = await db
    .select({
      dest: destinations,
      coverUrl: media.url,
      coverAlt: media.altText,
      packageCount: sql<number>`(select count(*)::int from packages where packages.destination_id = ${destinations.id})`,
    })
    .from(destinations)
    .leftJoin(media, eq(media.id, destinations.coverMediaId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(destinations.sortOrder), asc(destinations.name));
  return rows.map((row) => ({ ...row, packageCount: Number(row.packageCount) }));
}

export async function getAdminDestination(id: string) {
  const db = await getDb();
  const rows = await db
    .select({ dest: destinations, coverUrl: media.url })
    .from(destinations)
    .leftJoin(media, eq(media.id, destinations.coverMediaId))
    .where(eq(destinations.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const [categoryRows, galleryRows] = await Promise.all([
    db.select().from(destinationCategories).where(eq(destinationCategories.destinationId, id)),
    db
      .select({ gallery: destinationGalleries, url: media.url, alt: media.altText })
      .from(destinationGalleries)
      .innerJoin(media, eq(media.id, destinationGalleries.mediaId))
      .where(eq(destinationGalleries.destinationId, id))
      .orderBy(asc(destinationGalleries.sortOrder)),
  ]);
  return { ...row, categories: categoryRows.map((c) => c.category), gallery: galleryRows };
}

export async function listAdminPackages(filters: { q?: string; status?: string; destinationId?: string } = {}) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(packages.name, pattern), ilike(packages.slug, pattern)) as SQL);
  }
  if (filters.status) conditions.push(sql`${packages.status}::text = ${filters.status}`);
  if (filters.destinationId) conditions.push(eq(packages.destinationId, filters.destinationId));
  const rows = await db
    .select({
      pkg: packages,
      destinationName: destinations.name,
      destinationCountry: destinations.country,
      coverUrl: media.url,
      usdPrice: sql<string | null>`(select price_per_person from package_pricing where package_id = ${packages.id} and currency = 'USD' and is_active = true limit 1)`,
      nprPrice: sql<string | null>`(select price_per_person from package_pricing where package_id = ${packages.id} and currency = 'NPR' and is_active = true limit 1)`,
      bookingCount: sql<number>`(select count(*)::int from bookings where bookings.package_id = ${packages.id})`,
    })
    .from(packages)
    .innerJoin(destinations, eq(destinations.id, packages.destinationId))
    .leftJoin(media, eq(media.id, packages.coverMediaId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(asc(packages.sortOrder), asc(packages.name));
  return rows.map((row) => ({ ...row, bookingCount: Number(row.bookingCount) }));
}

export async function getAdminPackage(id: string) {
  const db = await getDb();
  const rows = await db
    .select({ pkg: packages, destinationName: destinations.name, coverUrl: media.url })
    .from(packages)
    .innerJoin(destinations, eq(destinations.id, packages.destinationId))
    .leftJoin(media, eq(media.id, packages.coverMediaId))
    .where(eq(packages.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const [pricing, options, departures, itinerary, inclusions, exclusions, categories, gallery, bookingCount] = await Promise.all([
    db.select().from(packagePricing).where(eq(packagePricing.packageId, id)),
    db.select().from(packageOptions).where(eq(packageOptions.packageId, id)).orderBy(asc(packageOptions.sortOrder)),
    db.select().from(packageDepartures).where(eq(packageDepartures.packageId, id)).orderBy(asc(packageDepartures.departureDate)),
    db.select().from(packageItineraries).where(eq(packageItineraries.packageId, id)).orderBy(asc(packageItineraries.dayNumber)),
    db.select().from(packageInclusions).where(eq(packageInclusions.packageId, id)).orderBy(asc(packageInclusions.sortOrder)),
    db.select().from(packageExclusions).where(eq(packageExclusions.packageId, id)).orderBy(asc(packageExclusions.sortOrder)),
    db.select().from(packageCategories).where(eq(packageCategories.packageId, id)),
    db
      .select({ image: packageImages, url: media.url, alt: media.altText })
      .from(packageImages)
      .innerJoin(media, eq(media.id, packageImages.mediaId))
      .where(eq(packageImages.packageId, id))
      .orderBy(asc(packageImages.sortOrder)),
    db.select({ count: sql<number>`count(*)::int` }).from(bookings).where(eq(bookings.packageId, id)),
  ]);
  return {
    ...row,
    pricing,
    options,
    departures,
    itinerary,
    inclusions,
    exclusions,
    categories: categories.map((c) => c.category),
    gallery,
    bookingCount: Number(bookingCount[0]?.count ?? 0),
  };
}

export async function listAllDestinationOptions() {
  const db = await getDb();
  return db.select({ id: destinations.id, name: destinations.name, country: destinations.country, status: destinations.status }).from(destinations).orderBy(asc(destinations.name));
}

/* ────────────────────────────── media ────────────────────────────── */

export async function listAdminMedia(folder?: string) {
  const db = await getDb();
  return db
    .select()
    .from(media)
    .where(folder ? eq(media.folder, folder) : undefined)
    .orderBy(desc(media.createdAt));
}

export async function getMediaUsage(mediaId: string) {
  const db = await getDb();
  const [destinationCovers, destinationGallery, packageCovers, packageGallery, blogCovers, homepageMedia] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(destinations).where(eq(destinations.coverMediaId, mediaId)),
    db.select({ count: sql<number>`count(*)::int` }).from(destinationGalleries).where(eq(destinationGalleries.mediaId, mediaId)),
    db.select({ count: sql<number>`count(*)::int` }).from(packages).where(eq(packages.coverMediaId, mediaId)),
    db.select({ count: sql<number>`count(*)::int` }).from(packageImages).where(eq(packageImages.mediaId, mediaId)),
    db.select({ count: sql<number>`count(*)::int` }).from(blogPosts).where(eq(blogPosts.coverMediaId, mediaId)),
    db.select({ count: sql<number>`count(*)::int` }).from(homepageSections).where(eq(homepageSections.mediaId, mediaId)),
  ]);
  const usage = [
    { label: "destination cover", count: Number(destinationCovers[0]?.count ?? 0) },
    { label: "destination gallery", count: Number(destinationGallery[0]?.count ?? 0) },
    { label: "package cover", count: Number(packageCovers[0]?.count ?? 0) },
    { label: "package gallery", count: Number(packageGallery[0]?.count ?? 0) },
    { label: "blog cover", count: Number(blogCovers[0]?.count ?? 0) },
    { label: "homepage section", count: Number(homepageMedia[0]?.count ?? 0) },
  ].filter((entry) => entry.count > 0);
  return { total: usage.reduce((sum, entry) => sum + entry.count, 0), usage };
}

/* ────────────────────────────── blog & pages ────────────────────────────── */

export async function listAdminBlogPosts(filters: { q?: string; status?: string } = {}) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(blogPosts.title, pattern), ilike(blogPosts.slug, pattern)) as SQL);
  }
  if (filters.status) conditions.push(sql`${blogPosts.status}::text = ${filters.status}`);
  return db
    .select({
      post: blogPosts,
      categoryName: blogCategories.name,
      coverUrl: media.url,
      authorName: sql<string | null>`(select full_name from users where users.id = ${blogPosts.authorId})`,
    })
    .from(blogPosts)
    .leftJoin(blogCategories, eq(blogCategories.id, blogPosts.categoryId))
    .leftJoin(media, eq(media.id, blogPosts.coverMediaId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(blogPosts.updatedAt));
}

export async function getAdminBlogPost(id: string) {
  const db = await getDb();
  const rows = await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
  const post = rows[0];
  if (!post) return null;
  const tagRows = await db
    .select({ name: blogTags.name })
    .from(blogPostTags)
    .innerJoin(blogTags, eq(blogTags.id, blogPostTags.tagId))
    .where(eq(blogPostTags.postId, id));
  return { post, tags: tagRows.map((row) => row.name) };
}

export async function listBlogCategoriesWithCount() {
  const db = await getDb();
  const rows = await db
    .select({
      category: blogCategories,
      postCount: sql<number>`(select count(*)::int from blog_posts where blog_posts.category_id = ${blogCategories.id})`,
    })
    .from(blogCategories)
    .orderBy(asc(blogCategories.name));
  return rows.map((row) => ({ ...row, postCount: Number(row.postCount) }));
}

export async function listAdminPages() {
  const db = await getDb();
  return db
    .select({
      page: pagesTable,
      updatedByName: sql<string | null>`(select full_name from users where users.id = ${pagesTable.updatedBy})`,
    })
    .from(pagesTable)
    .orderBy(asc(pagesTable.title));
}

export async function getAdminPage(id: string) {
  const db = await getDb();
  const rows = await db.select().from(pagesTable).where(eq(pagesTable.id, id)).limit(1);
  return rows[0] ?? null;
}

/* ────────────────────────────── testimonials & reviews ────────────────────────────── */

export async function listAdminTestimonials() {
  const db = await getDb();
  return db.select().from(testimonials).orderBy(asc(testimonials.sortOrder), desc(testimonials.createdAt));
}

export async function getAdminTestimonial(id: string) {
  const db = await getDb();
  const rows = await db.select().from(testimonials).where(eq(testimonials.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listAdminReviews(status?: string) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (status) conditions.push(sql`${reviews.status}::text = ${status}`);
  return db
    .select({
      review: reviews,
      userName: users.fullName,
      userEmail: users.email,
      bookingReference: bookings.reference,
      packageName: packages.name,
      destinationName: destinations.name,
    })
    .from(reviews)
    .innerJoin(users, eq(users.id, reviews.userId))
    .leftJoin(bookings, eq(bookings.id, reviews.bookingId))
    .leftJoin(packages, eq(packages.id, reviews.packageId))
    .leftJoin(destinations, eq(destinations.id, reviews.destinationId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(reviews.createdAt));
}

/* ────────────────────────────── enquiries & support ────────────────────────────── */

export async function listAdminEnquiries(filters: { q?: string; status?: string } = {}) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(enquiries.name, pattern), ilike(enquiries.email, pattern), ilike(enquiries.subject, pattern)) as SQL);
  }
  if (filters.status) conditions.push(sql`${enquiries.status}::text = ${filters.status}`);
  return db
    .select({
      enquiry: enquiries,
      destinationName: destinations.name,
      assignedName: sql<string | null>`(select full_name from users where users.id = ${enquiries.assignedTo})`,
    })
    .from(enquiries)
    .leftJoin(destinations, eq(destinations.id, enquiries.destinationId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(enquiries.createdAt));
}

export async function getAdminEnquiry(id: string) {
  const db = await getDb();
  const rows = await db
    .select({
      enquiry: enquiries,
      destinationName: destinations.name,
      assignedName: sql<string | null>`(select full_name from users where users.id = ${enquiries.assignedTo})`,
    })
    .from(enquiries)
    .leftJoin(destinations, eq(destinations.id, enquiries.destinationId))
    .where(eq(enquiries.id, id))
    .limit(1);
  if (!rows[0]) return null;
  const notes = await db
    .select({ note: enquiryNotes, authorName: users.fullName })
    .from(enquiryNotes)
    .leftJoin(users, eq(users.id, enquiryNotes.authorId))
    .where(eq(enquiryNotes.enquiryId, id))
    .orderBy(desc(enquiryNotes.createdAt));
  return { ...rows[0], notes };
}

export async function listAdminSupport(filters: { q?: string; status?: string } = {}) {
  const db = await getDb();
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(supportTickets.subject, pattern), ilike(supportTickets.ticketNumber, pattern), ilike(users.email, pattern), ilike(users.fullName, pattern)) as SQL);
  }
  if (filters.status) conditions.push(sql`${supportTickets.status}::text = ${filters.status}`);
  return db
    .select({
      ticket: supportTickets,
      userName: users.fullName,
      userEmail: users.email,
      bookingReference: bookings.reference,
      assignedName: sql<string | null>`(select full_name from users where users.id = ${supportTickets.assignedTo})`,
      messageCount: sql<number>`(select count(*)::int from support_messages where support_messages.ticket_id = ${supportTickets.id})`,
    })
    .from(supportTickets)
    .innerJoin(users, eq(users.id, supportTickets.userId))
    .leftJoin(bookings, eq(bookings.id, supportTickets.bookingId))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(supportTickets.updatedAt));
}

export async function getAdminSupportTicket(id: string) {
  const db = await getDb();
  const rows = await db
    .select({
      ticket: supportTickets,
      customerName: users.fullName,
      customerEmail: users.email,
      customerId: users.id,
      bookingReference: bookings.reference,
      assignedName: sql<string | null>`(select full_name from users where users.id = ${supportTickets.assignedTo})`,
    })
    .from(supportTickets)
    .innerJoin(users, eq(users.id, supportTickets.userId))
    .leftJoin(bookings, eq(bookings.id, supportTickets.bookingId))
    .where(eq(supportTickets.id, id))
    .limit(1);
  if (!rows[0]) return null;
  const messages = await db
    .select({
      message: supportMessages,
      senderName: sql<string | null>`(select full_name from users where users.id = ${supportMessages.senderId})`,
      senderRole: sql<string | null>`(select roles.name from user_roles join roles on roles.id = user_roles.role_id where user_roles.user_id = ${supportMessages.senderId} order by case roles.name when 'customer' then 1 else 0 end limit 1)`,
    })
    .from(supportMessages)
    .where(eq(supportMessages.ticketId, id))
    .orderBy(asc(supportMessages.createdAt));
  return { ...rows[0], messages };
}

/* ────────────────────────────── users & roles ────────────────────────────── */

export async function listAdminUsers(filters: { q?: string; role?: string; status?: string; page?: number; perPage?: number } = {}) {
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(50, Math.max(1, filters.perPage ?? 20));
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(users.fullName, pattern), ilike(users.email, pattern)) as SQL);
  }
  if (filters.status) conditions.push(sql`${users.status}::text = ${filters.status}`);
  if (filters.role) {
    conditions.push(
      sql`exists (select 1 from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = ${users.id} and r.name = ${filters.role})`,
    );
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const [countRows, rows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(users).where(where),
    db
      .select({
        user: {
          id: users.id,
          email: users.email,
          fullName: users.fullName,
          phone: users.phone,
          country: users.country,
          status: users.status,
          emailVerifiedAt: users.emailVerifiedAt,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
        },
        rolesCsv: sql<string>`(select coalesce(string_agg(r.name, ',' order by r.name), '') from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = ${users.id})`,
        bookingCount: sql<number>`(select count(*)::int from bookings where bookings.user_id = ${users.id})`,
      })
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(perPage)
      .offset((page - 1) * perPage),
  ]);
  const total = Number(countRows[0]?.count ?? 0);
  return {
    items: rows.map((row) => ({ ...row, roles: row.rolesCsv ? row.rolesCsv.split(",") : [], bookingCount: Number(row.bookingCount) })),
    total,
    page,
    perPage,
    totalPages: Math.max(1, Math.ceil(total / perPage)),
  };
}

export async function getAdminUser(id: string) {
  const db = await getDb();
  const rows = await db
    .select({ user: users, profile: userProfiles })
    .from(users)
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(eq(users.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  const roleRows = await db
    .select({ id: roles.id, name: roles.name, label: roles.label })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, id));
  const [bookingCount, ticketCount] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(bookings).where(eq(bookings.userId, id)),
    db.select({ count: sql<number>`count(*)::int` }).from(supportTickets).where(eq(supportTickets.userId, id)),
  ]);
  return {
    ...row,
    roles: roleRows,
    bookingCount: Number(bookingCount[0]?.count ?? 0),
    ticketCount: Number(ticketCount[0]?.count ?? 0),
  };
}

export async function listRolesWithPermissions() {
  const db = await getDb();
  const [roleRows, permissionRows, mappingRows, userCountRows] = await Promise.all([
    db.select().from(roles).orderBy(asc(roles.name)),
    db.select().from(permissions).orderBy(asc(permissions.key)),
    db
      .select({ roleId: rolePermissions.roleId, key: permissions.key })
      .from(rolePermissions)
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId)),
    db.select({ roleId: userRoles.roleId, count: sql<number>`count(*)::int` }).from(userRoles).groupBy(userRoles.roleId),
  ]);
  return roleRows.map((role) => ({
    role,
    permissionKeys: mappingRows.filter((row) => row.roleId === role.id).map((row) => row.key),
    userCount: Number(userCountRows.find((row) => row.roleId === role.id)?.count ?? 0),
  })).map((item) => ({ ...item, allPermissions: permissionRows }));
}

/* ────────────────────────────── misc admin lists ────────────────────────────── */

export async function listAdminAuditLogs(filters: { q?: string; entityType?: string; page?: number; perPage?: number } = {}) {
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(100, Math.max(1, filters.perPage ?? 30));
  const conditions: SQL[] = [];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(or(ilike(auditLogs.description, pattern), ilike(auditLogs.action, pattern), ilike(auditLogs.actorEmail, pattern)) as SQL);
  }
  if (filters.entityType) conditions.push(eq(auditLogs.entityType, filters.entityType));
  const where = conditions.length ? and(...conditions) : undefined;
  const [countRows, items] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(auditLogs).where(where),
    db.select().from(auditLogs).where(where).orderBy(desc(auditLogs.createdAt)).limit(perPage).offset((page - 1) * perPage),
  ]);
  const total = Number(countRows[0]?.count ?? 0);
  return { items, total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function listEmailDeliveries(filters: { status?: string; page?: number; perPage?: number } = {}) {
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(100, Math.max(1, filters.perPage ?? 25));
  const where = filters.status ? sql`${emailDeliveries.status}::text = ${filters.status}` : undefined;
  const [countRows, items, statusRows] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(emailDeliveries).where(where),
    db.select().from(emailDeliveries).where(where).orderBy(desc(emailDeliveries.createdAt)).limit(perPage).offset((page - 1) * perPage),
    db.select({ status: emailDeliveries.status, count: sql<number>`count(*)::int` }).from(emailDeliveries).groupBy(emailDeliveries.status),
  ]);
  const total = Number(countRows[0]?.count ?? 0);
  const statusCounts: Record<string, number> = {};
  for (const row of statusRows) statusCounts[row.status] = Number(row.count);
  return { items, total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)), statusCounts };
}

export async function getReportData() {
  const db = await getDb();
  const [bookingRows, userRows, reviewRows, supportRows, enquiryRows, destRows] = await Promise.all([
    db
      .select({
        id: bookings.id,
        reference: bookings.reference,
        status: bookings.status,
        source: bookings.source,
        currency: bookings.currency,
        total: bookings.total,
        baseTotal: bookings.baseTotal,
        adults: bookings.adults,
        children: bookings.children,
        infants: bookings.infants,
        createdAt: bookings.createdAt,
        confirmedAt: bookings.confirmedAt,
        completedAt: bookings.completedAt,
        packageId: bookings.packageId,
        destinationId: bookings.destinationId,
        packageName: packages.name,
        destinationName: destinations.name,
      })
      .from(bookings)
      .leftJoin(packages, eq(packages.id, bookings.packageId))
      .leftJoin(destinations, eq(destinations.id, bookings.destinationId))
      .where(isNull(bookings.archivedAt))
      .orderBy(desc(bookings.createdAt)),
    db.select({ count: sql<number>`count(*)::int` }).from(users),
    db.select({ status: reviews.status, count: sql<number>`count(*)::int`, avg: sql<string>`coalesce(avg(rating), 0)::text` }).from(reviews).groupBy(reviews.status),
    db.select({ status: supportTickets.status, count: sql<number>`count(*)::int` }).from(supportTickets).groupBy(supportTickets.status),
    db.select({ status: enquiries.status, count: sql<number>`count(*)::int` }).from(enquiries).groupBy(enquiries.status),
    db.select({ count: sql<number>`count(*)::int` }).from(destinations).where(eq(destinations.status, "published")),
  ]);
  return {
    bookings: bookingRows,
    totalUsers: Number(userRows[0]?.count ?? 0),
    reviews: reviewRows.map((row) => ({ status: row.status, count: Number(row.count), average: Number(row.avg) })),
    support: supportRows.map((row) => ({ status: row.status, count: Number(row.count) })),
    enquiries: enquiryRows.map((row) => ({ status: row.status, count: Number(row.count) })),
    publishedDestinations: Number(destRows[0]?.count ?? 0),
  };
}

export type ReportData = Awaited<ReturnType<typeof getReportData>>;

/* ────────────────────────────── homepage & settings ────────────────────────────── */

export async function listHomepageSectionsForAdmin() {
  const db = await getDb();
  return db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder));
}

export async function listSiteSettingsForAdmin() {
  const db = await getDb();
  return db.select().from(siteSettings).orderBy(asc(siteSettings.key));
}

export async function getAdminCurrencyRow() {
  const db = await getDb();
  const rows = await db.select().from(currencySettings).where(eq(currencySettings.id, 1)).limit(1);
  return rows[0] ?? null;
}

export async function listMediaOptions() {
  const db = await getDb();
  return db.select({ id: media.id, url: media.url, altText: media.altText, title: media.title, folder: media.folder }).from(media).orderBy(desc(media.createdAt));
}

export { PACKAGE_FALLBACK_IMAGE };
