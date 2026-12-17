"use server";

import Decimal from "decimal.js";
import { and, asc, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import {
  blogCategories,
  blogPostTags,
  blogPosts,
  blogTags,
  bookings,
  destinations,
  destinationCategories,
  destinationGalleries,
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
  reviews,
  siteSettings,
  testimonials,
} from "@/db/schema";
import { assertPermission } from "@/lib/auth/session";
import { TRAVEL_CATEGORIES, OPTION_CATEGORY_ORDER } from "@/lib/constants";
import { AppError } from "@/lib/errors";
import { PERMISSIONS } from "@/lib/permissions";
import { deleteStoredFile, uploadFile } from "@/lib/storage";
import { isISODate, slugify } from "@/lib/utils";
import { adminReviewDecisionSchema, flattenZodErrors } from "@/lib/validation/schemas";
import { getMediaUsage } from "@/server/repositories/admin-repository";
import { writeAuditLog } from "@/server/services/audit-service";
import { createNotification } from "@/server/services/notification-service";
import { DEFAULT_SITE_SETTINGS } from "@/server/services/settings-service";
import {
  completeAction,
  formCheckbox,
  formInt,
  formList,
  formNullable,
  formText,
  isUniqueViolation,
  isValidUuid,
  normalizeSlug,
  requireText,
} from "./admin-helpers";

const CONTENT_STATUSES = ["draft", "published", "archived"] as const;
type ContentStatus = (typeof CONTENT_STATUSES)[number];

function parseStatus(raw: string): ContentStatus {
  return (CONTENT_STATUSES as readonly string[]).includes(raw) ? (raw as ContentStatus) : "draft";
}

function mediaIdOrNull(formData: FormData, key: string): string | null {
  const value = formNullable(formData, key);
  if (!value) return null;
  if (!isValidUuid(value)) throw new AppError("VALIDATION", "Choose a valid media item.");
  return value;
}

function parseLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function parsePrice(raw: string, label: string, required = false): string | null {
  const value = raw.trim();
  if (!value) {
    if (required) throw new AppError("VALIDATION", `${label} is required.`);
    return null;
  }
  let amount: Decimal;
  try {
    amount = new Decimal(value);
  } catch {
    throw new AppError("VALIDATION", `${label} must be a valid number.`);
  }
  if (!amount.isFinite() || amount.lt(0) || amount.gt(100_000_000)) {
    throw new AppError("VALIDATION", `${label} is out of range.`);
  }
  return amount.toDecimalPlaces(2).toFixed(2);
}

/* ────────────────────────────── destinations ────────────────────────────── */

export async function saveDestinationFormAction(formData: FormData): Promise<never> {
  const id = formNullable(formData, "id");
  return completeAction(id ? `/admin/destinations/${id}` : "/admin/destinations/new", async () => {
    const actor = await assertPermission(PERMISSIONS.DESTINATIONS_MANAGE);
    const db = await getDb();
    const name = requireText(formText(formData, "name"), "Name", 2, 180);
    const slug = normalizeSlug(formText(formData, "slug"), name);
    const country = requireText(formText(formData, "country"), "Country", 2, 100);
    const shortDescription = requireText(formText(formData, "shortDescription"), "Short description", 10, 1200);
    const fullDescription = requireText(formText(formData, "fullDescription"), "Full description", 20, 30000);
    const status = parseStatus(formText(formData, "status"));
    const categories = [...new Set(formList(formData, "categories"))].filter((c) => (TRAVEL_CATEGORIES as readonly string[]).includes(c));
    const galleryIds = [...new Set(formList(formData, "galleryMediaIds").filter(isValidUuid))];
    const now = new Date();

    const existing = id
      ? (await db.select().from(destinations).where(eq(destinations.id, id)).limit(1))[0]
      : undefined;
    if (id && !existing) throw new AppError("NOT_FOUND", "Destination not found.");
    if (id) {
      const clash = await db.select({ id: destinations.id }).from(destinations).where(and(eq(destinations.slug, slug), ne(destinations.id, id))).limit(1);
      if (clash[0]) throw new AppError("CONFLICT", "That slug is already used by another destination.");
    }

    const values = {
      name,
      slug,
      country,
      region: formNullable(formData, "region"),
      shortDescription,
      fullDescription,
      bestTimeToVisit: formNullable(formData, "bestTimeToVisit"),
      travelInfo: formNullable(formData, "travelInfo"),
      popularActivities: parseLines(formText(formData, "popularActivities")),
      coverMediaId: mediaIdOrNull(formData, "coverMediaId"),
      featured: formCheckbox(formData, "featured"),
      status,
      seoTitle: formNullable(formData, "seoTitle"),
      seoDescription: formNullable(formData, "seoDescription"),
      sortOrder: formInt(formData, "sortOrder", 0),
      updatedAt: now,
      publishedAt: status === "published" ? (existing?.publishedAt ?? now) : existing?.publishedAt ?? null,
      archivedAt: status === "archived" ? (existing?.archivedAt ?? now) : null,
    };

    let savedId: string;
    try {
      if (id) {
        await db.update(destinations).set(values).where(eq(destinations.id, id));
        savedId = id;
      } else {
        const inserted = await db.insert(destinations).values(values).returning({ id: destinations.id });
        savedId = inserted[0].id;
      }
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError("CONFLICT", "That slug is already used by another destination.");
      throw error;
    }

    await db.delete(destinationCategories).where(eq(destinationCategories.destinationId, savedId));
    if (categories.length) {
      await db.insert(destinationCategories).values(categories.map((category) => ({ destinationId: savedId, category })));
    }
    await db.delete(destinationGalleries).where(eq(destinationGalleries.destinationId, savedId));
    if (galleryIds.length) {
      await db.insert(destinationGalleries).values(galleryIds.map((mediaId, index) => ({ destinationId: savedId, mediaId, sortOrder: index })));
    }

    await writeAuditLog({
      actor,
      action: id ? "destination.updated" : "destination.created",
      entityType: "destination",
      entityId: savedId,
      description: `Destination "${name}" ${id ? "updated" : "created"} (${status}).`,
      metadata: { slug, status, featured: values.featured },
    });
    revalidatePath("/");
    revalidatePath("/destinations");
    revalidatePath(`/destinations/${slug}`);
    revalidatePath("/plan");
    revalidatePath("/admin/destinations");
    return { path: `/admin/destinations/${savedId}`, message: `Destination "${name}" saved.` };
  });
}

export async function deleteDestinationFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/destinations", async () => {
    const actor = await assertPermission(PERMISSIONS.DESTINATIONS_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Destination is invalid.");
    const db = await getDb();
    const rows = await db.select().from(destinations).where(eq(destinations.id, id)).limit(1);
    const destination = rows[0];
    if (!destination) throw new AppError("NOT_FOUND", "Destination not found.");
    const pkgCount = await db.select({ count: sql<number>`count(*)::int` }).from(packages).where(eq(packages.destinationId, id));
    if (Number(pkgCount[0]?.count ?? 0) > 0) {
      throw new AppError("CONFLICT", "This destination still has travel packages. Delete or move those packages first.");
    }
    await db.delete(destinations).where(eq(destinations.id, id));
    await writeAuditLog({
      actor,
      action: "destination.deleted",
      entityType: "destination",
      entityId: id,
      description: `Destination "${destination.name}" deleted.`,
    });
    revalidatePath("/");
    revalidatePath("/destinations");
    revalidatePath("/plan");
    revalidatePath("/admin/destinations");
    return `Destination "${destination.name}" deleted.`;
  });
}

/* ────────────────────────────── packages ────────────────────────────── */

export async function savePackageFormAction(formData: FormData): Promise<never> {
  const id = formNullable(formData, "id");
  return completeAction(id ? `/admin/packages/${id}` : "/admin/packages/new", async () => {
    const actor = await assertPermission(PERMISSIONS.PACKAGES_MANAGE);
    const db = await getDb();
    const destinationId = formText(formData, "destinationId");
    if (!isValidUuid(destinationId)) throw new AppError("VALIDATION", "Choose a destination.");
    const destinationRow = (await db.select({ id: destinations.id }).from(destinations).where(eq(destinations.id, destinationId)).limit(1))[0];
    if (!destinationRow) throw new AppError("VALIDATION", "Choose a valid destination.");

    const name = requireText(formText(formData, "name"), "Package name", 3, 200);
    const slug = normalizeSlug(formText(formData, "slug"), name);
    const shortDescription = requireText(formText(formData, "shortDescription"), "Short description", 10, 1500);
    const fullDescription = requireText(formText(formData, "fullDescription"), "Full description", 20, 30000);
    const status = parseStatus(formText(formData, "status"));
    const durationDays = formInt(formData, "durationDays", 0);
    const durationNights = formInt(formData, "durationNights", 0);
    if (durationDays < 1 || durationDays > 120) throw new AppError("VALIDATION", "Duration in days must be between 1 and 120.");
    if (durationNights < 0 || durationNights > 120) throw new AppError("VALIDATION", "Duration in nights must be between 0 and 120.");
    const minTravellers = formInt(formData, "minTravellers", 1);
    const maxTravellers = formInt(formData, "maxTravellers", 12);
    if (minTravellers < 1 || maxTravellers < minTravellers || maxTravellers > 60) {
      throw new AppError("VALIDATION", "Traveller range is invalid: minimum must be at least 1 and maximum must be at least the minimum.");
    }
    const categories = [...new Set(formList(formData, "categories"))].filter((c) => (TRAVEL_CATEGORIES as readonly string[]).includes(c));
    const galleryIds = [...new Set(formList(formData, "galleryMediaIds").filter(isValidUuid))];

    const existing = id ? (await db.select().from(packages).where(eq(packages.id, id)).limit(1))[0] : undefined;
    if (id && !existing) throw new AppError("NOT_FOUND", "Travel package not found.");
    if (id) {
      const clash = await db.select({ id: packages.id }).from(packages).where(and(eq(packages.slug, slug), ne(packages.id, id))).limit(1);
      if (clash[0]) throw new AppError("CONFLICT", "That slug is already used by another package.");
    }

    const now = new Date();
    const values = {
      destinationId,
      name,
      slug,
      shortDescription,
      fullDescription,
      coverMediaId: mediaIdOrNull(formData, "coverMediaId"),
      durationDays,
      durationNights,
      minTravellers,
      maxTravellers,
      departureInfo: formNullable(formData, "departureInfo"),
      accommodationDetails: formNullable(formData, "accommodationDetails"),
      transportationDetails: formNullable(formData, "transportationDetails"),
      guideInfo: formNullable(formData, "guideInfo"),
      activities: formNullable(formData, "activities"),
      additionalInfo: formNullable(formData, "additionalInfo"),
      importantNotes: formNullable(formData, "importantNotes"),
      preparationRequirements: formNullable(formData, "preparationRequirements"),
      allowCustomDates: formCheckbox(formData, "allowCustomDates"),
      featured: formCheckbox(formData, "featured"),
      status,
      seoTitle: formNullable(formData, "seoTitle"),
      seoDescription: formNullable(formData, "seoDescription"),
      sortOrder: formInt(formData, "sortOrder", 0),
      updatedAt: now,
      publishedAt: status === "published" ? (existing?.publishedAt ?? now) : existing?.publishedAt ?? null,
      archivedAt: status === "archived" ? (existing?.archivedAt ?? now) : null,
    };

    // Parse pricing before writing anything so validation errors leave the DB untouched.
    const priceFields: Record<string, { price: string; child: string | null; infant: string }> = {};
    for (const currency of ["USD", "NPR"] as const) {
      const price = parsePrice(formText(formData, `price${currency}`), `${currency} adult price`);
      if (price === null) continue;
      priceFields[currency] = {
        price,
        child: parsePrice(formText(formData, `child${currency}`), `${currency} child price`),
        infant: parsePrice(formText(formData, `infant${currency}`), `${currency} infant price`) ?? "0",
      };
    }

    // Parse itinerary: each line "Day number | Title | Description".
    const itineraryLines = formText(formData, "itinerary").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const itinerary: Array<{ dayNumber: number; title: string; description: string }> = [];
    for (const line of itineraryLines) {
      const parts = line.split("|").map((part) => part.trim());
      const dayNumber = Number.parseInt(parts[0] ?? "", 10);
      if (!Number.isFinite(dayNumber) || dayNumber < 1) {
        throw new AppError("VALIDATION", "Itinerary lines must start with a day number, for example: 1 | Arrival in Kathmandu | Meet your guide and transfer to your hotel.");
      }
      const title = (parts[1] ?? "").trim();
      const description = parts.slice(2).join(" | ").trim();
      if (!title || !description) {
        throw new AppError("VALIDATION", `Day ${dayNumber} needs a title and description (Day | Title | Description).`);
      }
      if (itinerary.some((item) => item.dayNumber === dayNumber)) {
        throw new AppError("VALIDATION", `Day ${dayNumber} appears more than once in the itinerary.`);
      }
      itinerary.push({ dayNumber, title, description });
    }
    itinerary.sort((a, b) => a.dayNumber - b.dayNumber);
    const inclusions = parseLines(formText(formData, "inclusions"));
    const exclusions = parseLines(formText(formData, "exclusions"));

    let savedId: string;
    try {
      if (id) {
        await db.update(packages).set(values).where(eq(packages.id, id));
        savedId = id;
      } else {
        const inserted = await db.insert(packages).values(values).returning({ id: packages.id });
        savedId = inserted[0].id;
      }
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError("CONFLICT", "That slug is already used by another package.");
      throw error;
    }

    await db.delete(packageCategories).where(eq(packageCategories.packageId, savedId));
    if (categories.length) {
      await db.insert(packageCategories).values(categories.map((category) => ({ packageId: savedId, category })));
    }
    await db.delete(packageImages).where(eq(packageImages.packageId, savedId));
    if (galleryIds.length) {
      await db.insert(packageImages).values(galleryIds.map((mediaId, index) => ({ packageId: savedId, mediaId, sortOrder: index })));
    }
    await db.delete(packageItineraries).where(eq(packageItineraries.packageId, savedId));
    if (itinerary.length) {
      await db.insert(packageItineraries).values(itinerary.map((item) => ({ packageId: savedId, ...item })));
    }
    await db.delete(packageInclusions).where(eq(packageInclusions.packageId, savedId));
    if (inclusions.length) {
      await db.insert(packageInclusions).values(inclusions.map((text, index) => ({ packageId: savedId, text: text.slice(0, 500), sortOrder: index })));
    }
    await db.delete(packageExclusions).where(eq(packageExclusions.packageId, savedId));
    if (exclusions.length) {
      await db.insert(packageExclusions).values(exclusions.map((text, index) => ({ packageId: savedId, text: text.slice(0, 500), sortOrder: index })));
    }
    for (const currency of ["USD", "NPR"] as const) {
      const row = priceFields[currency];
      if (row) {
        await db
          .insert(packagePricing)
          .values({
            packageId: savedId,
            currency,
            pricePerPerson: row.price,
            childPricePerPerson: row.child,
            infantPricePerPerson: row.infant,
            isActive: true,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [packagePricing.packageId, packagePricing.currency],
            set: {
              pricePerPerson: row.price,
              childPricePerPerson: row.child,
              infantPricePerPerson: row.infant,
              isActive: true,
              updatedAt: now,
            },
          });
      } else {
        await db.delete(packagePricing).where(and(eq(packagePricing.packageId, savedId), eq(packagePricing.currency, currency)));
      }
    }

    await writeAuditLog({
      actor,
      action: id ? "package.updated" : "package.created",
      entityType: "package",
      entityId: savedId,
      description: `Package "${name}" ${id ? "updated" : "created"} (${status}).`,
      metadata: { slug, status, featured: values.featured, pricingCurrencies: Object.keys(priceFields) },
    });
    revalidatePath("/");
    revalidatePath("/packages");
    revalidatePath(`/packages/${slug}`);
    revalidatePath("/plan");
    revalidatePath("/admin/packages");
    return { path: `/admin/packages/${savedId}`, message: `Package "${name}" saved.` };
  });
}

export async function deletePackageFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/packages", async () => {
    const actor = await assertPermission(PERMISSIONS.PACKAGES_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Package is invalid.");
    const db = await getDb();
    const rows = await db.select().from(packages).where(eq(packages.id, id)).limit(1);
    const pkg = rows[0];
    if (!pkg) throw new AppError("NOT_FOUND", "Travel package not found.");
    const bookingCount = await db.select({ count: sql<number>`count(*)::int` }).from(bookings).where(eq(bookings.packageId, id));
    if (Number(bookingCount[0]?.count ?? 0) > 0) {
      throw new AppError("CONFLICT", "This package has bookings attached. Set it to Archived instead of deleting it.");
    }
    await db.delete(packages).where(eq(packages.id, id));
    await writeAuditLog({ actor, action: "package.deleted", entityType: "package", entityId: id, description: `Package "${pkg.name}" deleted.` });
    revalidatePath("/");
    revalidatePath("/packages");
    revalidatePath("/plan");
    revalidatePath("/admin/packages");
    return `Package "${pkg.name}" deleted.`;
  });
}

export async function addPackageOptionFormAction(formData: FormData): Promise<never> {
  const packageId = formText(formData, "packageId");
  return completeAction(`/admin/packages/${packageId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.PACKAGES_MANAGE);
    if (!isValidUuid(packageId)) throw new AppError("VALIDATION", "Package is invalid.");
    const db = await getDb();
    const category = formText(formData, "category");
    if (!(OPTION_CATEGORY_ORDER as readonly string[]).includes(category)) throw new AppError("VALIDATION", "Choose an option category.");
    const name = requireText(formText(formData, "name"), "Option name", 2, 160);
    const currency = formText(formData, "currency") === "NPR" ? "NPR" : "USD";
    const pricingUnit = formText(formData, "pricingUnit") === "per_booking" ? "per_booking" : "per_person";
    const price = parsePrice(formText(formData, "price") || "0", "Option price", true) as string;
    const existing = await db.select({ id: packages.id }).from(packages).where(eq(packages.id, packageId)).limit(1);
    if (!existing[0]) throw new AppError("NOT_FOUND", "Travel package not found.");
    const inserted = await db
      .insert(packageOptions)
      .values({
        packageId,
        category,
        name,
        description: formNullable(formData, "description"),
        price,
        currency,
        pricingUnit,
        isActive: formCheckbox(formData, "isActive"),
        sortOrder: formInt(formData, "sortOrder", 0),
      })
      .returning({ id: packageOptions.id });
    await writeAuditLog({
      actor,
      action: "package.option_added",
      entityType: "package",
      entityId: packageId,
      description: `Option "${name}" added to package.`,
      metadata: { optionId: inserted[0].id, category, price, currency, pricingUnit },
    });
    revalidatePath(`/admin/packages/${packageId}`);
    revalidatePath("/packages");
    return `Option "${name}" added.`;
  });
}

export async function deletePackageOptionFormAction(formData: FormData): Promise<never> {
  const packageId = formText(formData, "packageId");
  return completeAction(`/admin/packages/${packageId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.PACKAGES_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id) || !isValidUuid(packageId)) throw new AppError("VALIDATION", "Option is invalid.");
    const db = await getDb();
    const rows = await db.select().from(packageOptions).where(and(eq(packageOptions.id, id), eq(packageOptions.packageId, packageId))).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Option not found.");
    await db.delete(packageOptions).where(eq(packageOptions.id, id));
    await writeAuditLog({
      actor,
      action: "package.option_deleted",
      entityType: "package",
      entityId: packageId,
      description: `Option "${rows[0].name}" removed from package. Existing bookings keep their snapshot.`,
    });
    revalidatePath(`/admin/packages/${packageId}`);
    revalidatePath("/packages");
    return `Option "${rows[0].name}" removed. Existing bookings keep their saved selection.`;
  });
}

export async function addPackageDepartureFormAction(formData: FormData): Promise<never> {
  const packageId = formText(formData, "packageId");
  return completeAction(`/admin/packages/${packageId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.PACKAGES_MANAGE);
    if (!isValidUuid(packageId)) throw new AppError("VALIDATION", "Package is invalid.");
    const db = await getDb();
    const existing = await db.select({ id: packages.id }).from(packages).where(eq(packages.id, packageId)).limit(1);
    if (!existing[0]) throw new AppError("NOT_FOUND", "Travel package not found.");
    const departureDate = formText(formData, "departureDate");
    const returnDate = formText(formData, "returnDate");
    if (!isISODate(departureDate) || !isISODate(returnDate)) throw new AppError("VALIDATION", "Enter valid departure and return dates.");
    if (returnDate < departureDate) throw new AppError("VALIDATION", "Return date must be on or after departure.");
    const capacity = formInt(formData, "capacity", 12);
    if (capacity < 1 || capacity > 200) throw new AppError("VALIDATION", "Capacity must be between 1 and 200 travellers.");
    const status = formText(formData, "status") === "unavailable" ? "unavailable" : "available";
    try {
      await db.insert(packageDepartures).values({
        packageId,
        departureDate,
        returnDate,
        capacity,
        status,
        notes: formNullable(formData, "notes"),
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError("CONFLICT", "That departure date already exists for this package.");
      throw error;
    }
    await writeAuditLog({
      actor,
      action: "package.departure_added",
      entityType: "package",
      entityId: packageId,
      description: `Departure ${departureDate} added to package.`,
      metadata: { departureDate, returnDate, capacity, status },
    });
    revalidatePath(`/admin/packages/${packageId}`);
    revalidatePath("/packages");
    return `Departure on ${departureDate} added.`;
  });
}

export async function deletePackageDepartureFormAction(formData: FormData): Promise<never> {
  const packageId = formText(formData, "packageId");
  return completeAction(`/admin/packages/${packageId}`, async () => {
    const actor = await assertPermission(PERMISSIONS.PACKAGES_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id) || !isValidUuid(packageId)) throw new AppError("VALIDATION", "Departure is invalid.");
    const db = await getDb();
    const rows = await db.select().from(packageDepartures).where(and(eq(packageDepartures.id, id), eq(packageDepartures.packageId, packageId))).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Departure not found.");
    await db.delete(packageDepartures).where(eq(packageDepartures.id, id));
    await writeAuditLog({
      actor,
      action: "package.departure_deleted",
      entityType: "package",
      entityId: packageId,
      description: `Departure ${rows[0].departureDate} removed from package.`,
    });
    revalidatePath(`/admin/packages/${packageId}`);
    revalidatePath("/packages");
    return `Departure on ${rows[0].departureDate} removed.`;
  });
}

/* ────────────────────────────── blog ────────────────────────────── */

export async function saveBlogPostFormAction(formData: FormData): Promise<never> {
  const id = formNullable(formData, "id");
  return completeAction(id ? `/admin/blog/${id}` : "/admin/blog/new", async () => {
    const actor = await assertPermission(PERMISSIONS.BLOG_MANAGE);
    const db = await getDb();
    const title = requireText(formText(formData, "title"), "Title", 4, 220);
    const slug = normalizeSlug(formText(formData, "slug"), title);
    const excerpt = requireText(formText(formData, "excerpt"), "Excerpt", 10, 1000);
    const content = requireText(formText(formData, "content"), "Content", 20, 60000);
    const status = parseStatus(formText(formData, "status"));
    const categoryId = mediaIdOrNull(formData, "categoryId");
    const coverMediaId = mediaIdOrNull(formData, "coverMediaId");
    const tagNames = [...new Set(formText(formData, "tags").split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 12);
    const now = new Date();

    const existing = id ? (await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1))[0] : undefined;
    if (id && !existing) throw new AppError("NOT_FOUND", "Blog post not found.");
    if (id) {
      const clash = await db.select({ id: blogPosts.id }).from(blogPosts).where(and(eq(blogPosts.slug, slug), ne(blogPosts.id, id))).limit(1);
      if (clash[0]) throw new AppError("CONFLICT", "That slug is already used by another post.");
    }

    const values = {
      title,
      slug,
      excerpt,
      content,
      coverMediaId,
      categoryId,
      status,
      featured: formCheckbox(formData, "featured"),
      seoTitle: formNullable(formData, "seoTitle"),
      seoDescription: formNullable(formData, "seoDescription"),
      updatedAt: now,
      publishedAt: status === "published" ? (existing?.publishedAt ?? now) : existing?.publishedAt ?? null,
    };

    let savedId: string;
    try {
      if (id) {
        await db.update(blogPosts).set(values).where(eq(blogPosts.id, id));
        savedId = id;
      } else {
        const inserted = await db.insert(blogPosts).values({ ...values, authorId: actor.id }).returning({ id: blogPosts.id });
        savedId = inserted[0].id;
      }
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError("CONFLICT", "That slug is already used by another post.");
      throw error;
    }

    await db.delete(blogPostTags).where(eq(blogPostTags.postId, savedId));
    for (const tagName of tagNames) {
      const tagSlug = slugify(tagName);
      if (!tagSlug) continue;
      let tagRow = (await db.select().from(blogTags).where(eq(blogTags.slug, tagSlug)).limit(1))[0];
      if (!tagRow) {
        tagRow = (await db.insert(blogTags).values({ name: tagName.slice(0, 80), slug: tagSlug }).returning())[0];
      }
      await db.insert(blogPostTags).values({ postId: savedId, tagId: tagRow.id }).onConflictDoNothing();
    }

    await writeAuditLog({
      actor,
      action: id ? "blog.updated" : "blog.created",
      entityType: "blog_post",
      entityId: savedId,
      description: `Blog post "${title}" ${id ? "updated" : "created"} (${status}).`,
      metadata: { slug, status, tags: tagNames },
    });
    revalidatePath("/blog");
    revalidatePath(`/blog/${slug}`);
    revalidatePath("/");
    revalidatePath("/admin/blog");
    return { path: `/admin/blog/${savedId}`, message: `Post "${title}" saved.` };
  });
}

export async function deleteBlogPostFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/blog", async () => {
    const actor = await assertPermission(PERMISSIONS.BLOG_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Post is invalid.");
    const db = await getDb();
    const rows = await db.select().from(blogPosts).where(eq(blogPosts.id, id)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Blog post not found.");
    await db.delete(blogPosts).where(eq(blogPosts.id, id));
    await writeAuditLog({ actor, action: "blog.deleted", entityType: "blog_post", entityId: id, description: `Blog post "${rows[0].title}" deleted.` });
    revalidatePath("/blog");
    revalidatePath("/");
    revalidatePath("/admin/blog");
    return `Post "${rows[0].title}" deleted.`;
  });
}

export async function saveBlogCategoryFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/blog", async () => {
    const actor = await assertPermission(PERMISSIONS.BLOG_MANAGE);
    const db = await getDb();
    const name = requireText(formText(formData, "name"), "Category name", 2, 100);
    const slug = normalizeSlug(formText(formData, "slug"), name);
    try {
      await db.insert(blogCategories).values({ name, slug, description: formNullable(formData, "description") });
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError("CONFLICT", "A category with that slug already exists.");
      throw error;
    }
    await writeAuditLog({ actor, action: "blog.category_created", entityType: "blog_category", description: `Blog category "${name}" created.` });
    revalidatePath("/admin/blog");
    revalidatePath("/blog");
    return `Category "${name}" created.`;
  });
}

export async function deleteBlogCategoryFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/blog", async () => {
    const actor = await assertPermission(PERMISSIONS.BLOG_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Category is invalid.");
    const db = await getDb();
    const rows = await db.select().from(blogCategories).where(eq(blogCategories.id, id)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Category not found.");
    await db.delete(blogCategories).where(eq(blogCategories.id, id));
    await writeAuditLog({ actor, action: "blog.category_deleted", entityType: "blog_category", entityId: id, description: `Blog category "${rows[0].name}" deleted. Posts keep their content without a category.` });
    revalidatePath("/admin/blog");
    revalidatePath("/blog");
    return `Category "${rows[0].name}" deleted. Posts in it are now uncategorised.`;
  });
}

/* ────────────────────────────── pages ────────────────────────────── */

const PROTECTED_PAGE_SLUGS = ["privacy-policy", "terms-of-service"];

export async function savePageFormAction(formData: FormData): Promise<never> {
  const id = formNullable(formData, "id");
  return completeAction(id ? `/admin/pages/${id}` : "/admin/pages", async () => {
    const actor = await assertPermission(PERMISSIONS.PAGES_MANAGE);
    const db = await getDb();
    const title = requireText(formText(formData, "title"), "Title", 2, 200);
    const slug = normalizeSlug(formText(formData, "slug"), title);
    const content = requireText(formText(formData, "content"), "Content", 20, 60000);
    const status = parseStatus(formText(formData, "status"));
    const existing = id ? (await db.select().from(pagesTable).where(eq(pagesTable.id, id)).limit(1))[0] : undefined;
    if (id && !existing) throw new AppError("NOT_FOUND", "Page not found.");
    if (!id && PROTECTED_PAGE_SLUGS.includes(slug)) throw new AppError("CONFLICT", "That slug is reserved for a core legal page.");
    const clash = await db
      .select({ id: pagesTable.id })
      .from(pagesTable)
      .where(id ? and(eq(pagesTable.slug, slug), ne(pagesTable.id, id)) : eq(pagesTable.slug, slug))
      .limit(1);
    if (clash[0]) throw new AppError("CONFLICT", "That slug is already used by another page.");

    const values = {
      slug,
      title,
      content,
      status,
      seoTitle: formNullable(formData, "seoTitle"),
      seoDescription: formNullable(formData, "seoDescription"),
      updatedBy: actor.id,
      updatedAt: new Date(),
    };
    let savedId: string;
    if (id) {
      await db.update(pagesTable).set(values).where(eq(pagesTable.id, id));
      savedId = id;
    } else {
      const inserted = await db.insert(pagesTable).values(values).returning({ id: pagesTable.id });
      savedId = inserted[0].id;
    }
    await writeAuditLog({ actor, action: id ? "page.updated" : "page.created", entityType: "page", entityId: savedId, description: `Page "${title}" ${id ? "updated" : "created"} (${status}).`, metadata: { slug, status } });
    revalidatePath(`/legal/${slug}`);
    revalidatePath(`/${slug}`);
    revalidatePath("/admin/pages");
    return { path: `/admin/pages/${savedId}`, message: `Page "${title}" saved.` };
  });
}

export async function deletePageFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/pages", async () => {
    const actor = await assertPermission(PERMISSIONS.PAGES_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Page is invalid.");
    const db = await getDb();
    const rows = await db.select().from(pagesTable).where(eq(pagesTable.id, id)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Page not found.");
    if (PROTECTED_PAGE_SLUGS.includes(rows[0].slug)) throw new AppError("CONFLICT", "Core legal pages cannot be deleted. You can still edit their content.");
    await db.delete(pagesTable).where(eq(pagesTable.id, id));
    await writeAuditLog({ actor, action: "page.deleted", entityType: "page", entityId: id, description: `Page "${rows[0].title}" deleted.` });
    revalidatePath("/admin/pages");
    return `Page "${rows[0].title}" deleted.`;
  });
}

/* ────────────────────────────── homepage & settings ────────────────────────────── */

export async function updateHomepageSectionFormAction(formData: FormData): Promise<never> {
  const id = formText(formData, "id");
  const sectionKey = formText(formData, "sectionKey");
  return completeAction("/admin/homepage", async () => {
    const actor = await assertPermission(PERMISSIONS.CMS_MANAGE);
    const db = await getDb();
    const rows = id && isValidUuid(id)
      ? await db.select().from(homepageSections).where(eq(homepageSections.id, id)).limit(1)
      : await db.select().from(homepageSections).where(eq(homepageSections.sectionKey, sectionKey)).limit(1);
    const existing = rows[0];
    if (!existing) throw new AppError("NOT_FOUND", "Homepage section not found.");
    const title = requireText(formText(formData, "title"), "Title", 2, 300);
    const hasMediaField = formData.has("mediaId");
    const mediaId = hasMediaField ? mediaIdOrNull(formData, "mediaId") : existing.mediaId;
    if (hasMediaField && mediaId) {
      const exists = await db.select({ id: media.id }).from(media).where(eq(media.id, mediaId)).limit(1);
      if (!exists[0]) throw new AppError("VALIDATION", "Choose a valid image from the media library.");
    }
    const hasPublishedField = formData.has("isPublishedPresent");
    const isPublished = hasPublishedField ? formCheckbox(formData, "isPublished") : existing.isPublished;
    await db
      .update(homepageSections)
      .set({
        eyebrow: formNullable(formData, "eyebrow"),
        title,
        subtitle: formNullable(formData, "subtitle"),
        body: formNullable(formData, "body"),
        ctaLabel: formNullable(formData, "ctaLabel"),
        ctaUrl: formNullable(formData, "ctaUrl"),
        mediaId,
        isPublished,
        updatedAt: new Date(),
      })
      .where(eq(homepageSections.id, existing.id));
    await writeAuditLog({ actor, action: "cms.section_updated", entityType: "homepage_section", entityId: existing.id, description: `Homepage section "${existing.sectionKey}" updated.` });
    revalidatePath("/");
    revalidatePath("/admin/homepage");
    return `Section "${existing.sectionKey}" saved.`;
  });
}

export async function updateSiteSettingsFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/settings", async () => {
    const actor = await assertPermission(PERMISSIONS.SETTINGS_MANAGE);
    const db = await getDb();
    const now = new Date();
    const keys = Object.keys(DEFAULT_SITE_SETTINGS) as Array<keyof typeof DEFAULT_SITE_SETTINGS>;
    const updatedKeys: string[] = [];
    for (const key of keys) {
      const value = formText(formData, key);
      if (!value) {
        if (key === "brandName" || key === "contactEmail") throw new AppError("VALIDATION", `${key === "brandName" ? "Brand name" : "Contact email"} cannot be empty.`);
        continue;
      }
      const isUrlKey = key.endsWith("Url");
      const isEmailKey = key === "contactEmail";
      if (isUrlKey && !/^https?:\/\//.test(value)) throw new AppError("VALIDATION", "Social links must start with http:// or https://.");
      if (isEmailKey && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw new AppError("VALIDATION", "Enter a valid contact email.");
      await db
        .insert(siteSettings)
        .values({ key, value, updatedBy: actor.id, updatedAt: now })
        .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedBy: actor.id, updatedAt: now } });
      updatedKeys.push(key);
    }
    await writeAuditLog({
      actor,
      action: "settings.updated",
      entityType: "site_settings",
      description: `Site settings updated (${updatedKeys.length} fields).`,
      metadata: { keys: updatedKeys },
    });
    revalidatePath("/", "layout");
    revalidatePath("/admin/settings");
    return "Site settings saved.";
  });
}

/* ────────────────────────────── testimonials & reviews ────────────────────────────── */

export async function saveTestimonialFormAction(formData: FormData): Promise<never> {
  const id = formNullable(formData, "id");
  return completeAction("/admin/testimonials", async () => {
    const actor = await assertPermission(PERMISSIONS.TESTIMONIALS_MANAGE);
    const db = await getDb();
    const customerName = requireText(formText(formData, "customerName"), "Customer name", 2, 160);
    const quote = requireText(formText(formData, "quote"), "Quote", 10, 2000);
    const rating = formInt(formData, "rating", 5);
    if (rating < 1 || rating > 5) throw new AppError("VALIDATION", "Rating must be between 1 and 5.");
    const imageUrl = formNullable(formData, "imageUrl");
    if (imageUrl && !/^(https?:\/\/|\/)/.test(imageUrl)) throw new AppError("VALIDATION", "Image URL must be a full URL or a path starting with /.");
    const values = {
      customerName,
      location: formNullable(formData, "location"),
      quote,
      rating,
      imageUrl,
      destinationLabel: formNullable(formData, "destinationLabel"),
      featured: formCheckbox(formData, "featured"),
      published: formCheckbox(formData, "published"),
      sortOrder: formInt(formData, "sortOrder", 0),
      updatedAt: new Date(),
    };
    let savedId: string;
    if (id) {
      const existing = await db.select({ id: testimonials.id }).from(testimonials).where(eq(testimonials.id, id)).limit(1);
      if (!existing[0]) throw new AppError("NOT_FOUND", "Testimonial not found.");
      await db.update(testimonials).set(values).where(eq(testimonials.id, id));
      savedId = id;
    } else {
      const inserted = await db.insert(testimonials).values(values).returning({ id: testimonials.id });
      savedId = inserted[0].id;
    }
    await writeAuditLog({ actor, action: id ? "testimonial.updated" : "testimonial.created", entityType: "testimonial", entityId: savedId, description: `Testimonial from ${customerName} ${id ? "updated" : "created"}.` });
    revalidatePath("/");
    revalidatePath("/admin/testimonials");
    return `Testimonial from ${customerName} ${id ? "updated" : "created"}.`;
  });
}

export async function deleteTestimonialFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/testimonials", async () => {
    const actor = await assertPermission(PERMISSIONS.TESTIMONIALS_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Testimonial is invalid.");
    const db = await getDb();
    const rows = await db.select().from(testimonials).where(eq(testimonials.id, id)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Testimonial not found.");
    await db.delete(testimonials).where(eq(testimonials.id, id));
    await writeAuditLog({ actor, action: "testimonial.deleted", entityType: "testimonial", entityId: id, description: `Testimonial from ${rows[0].customerName} deleted.` });
    revalidatePath("/");
    revalidatePath("/admin/testimonials");
    return "Testimonial deleted.";
  });
}

export async function moderateReviewFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/reviews", async () => {
    const actor = await assertPermission(PERMISSIONS.REVIEWS_MODERATE);
    const parsed = adminReviewDecisionSchema.safeParse({
      reviewId: formText(formData, "reviewId"),
      decision: formText(formData, "decision"),
      featured: formCheckbox(formData, "featured"),
    });
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      throw new AppError("VALIDATION", issue.message);
    }
    const db = await getDb();
    const rows = await db.select().from(reviews).where(eq(reviews.id, parsed.data.reviewId)).limit(1);
    const review = rows[0];
    if (!review) throw new AppError("NOT_FOUND", "Review not found.");
    const decision = parsed.data.decision;
    const featured = decision === "approved" ? Boolean(parsed.data.featured) : false;
    await db
      .update(reviews)
      .set({
        status: decision,
        featured,
        moderatedBy: decision === "pending" ? null : actor.id,
        moderatedAt: decision === "pending" ? null : new Date(),
        updatedAt: new Date(),
      })
      .where(eq(reviews.id, review.id));
    await writeAuditLog({
      actor,
      action: "review.moderated",
      entityType: "review",
      entityId: review.id,
      description: `Review "${review.title}" marked ${decision}${featured ? " and featured" : ""}.`,
      metadata: { decision, featured, previousStatus: review.status },
    });
    if (decision !== "pending" && (decision !== review.status || featured !== review.featured)) {
      await createNotification({
        userId: review.userId,
        type: "review_moderated",
        title: decision === "approved" ? "Your review is published" : "Your review was not published",
        body:
          decision === "approved"
            ? `Thank you. Your review "${review.title}" is now live on the website${featured ? " and featured on the homepage" : ""}.`
            : `Our team reviewed "${review.title}" and could not publish it in its current form. Contact support if you would like to discuss it.`,
        link: "/dashboard/reviews",
      });
    }
    revalidatePath("/admin/reviews");
    revalidatePath("/");
    revalidatePath("/packages");
    revalidatePath("/dashboard/reviews");
    return `Review "${review.title}" marked ${decision}${featured ? " and featured" : ""}.`;
  });
}

/* ────────────────────────────── media ────────────────────────────── */

export async function uploadMediaFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/media", async () => {
    const actor = await assertPermission(PERMISSIONS.MEDIA_MANAGE);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new AppError("VALIDATION", "Choose an image file to upload.");
    const folderRaw = formText(formData, "folder").toLowerCase();
    const folder = /^[a-z0-9-]{2,40}$/.test(folderRaw) ? folderRaw : "general";
    const stored = await uploadFile(file, folder, "image");
    const db = await getDb();
    const altText = formText(formData, "altText").slice(0, 255);
    const title = formNullable(formData, "title");
    const inserted = await db
      .insert(media)
      .values({
        url: stored.url,
        pathname: stored.pathname,
        altText,
        title: title ? title.slice(0, 160) : null,
        mimeType: stored.mimeType,
        size: stored.size,
        folder,
        uploadedBy: actor.id,
      })
      .returning({ id: media.id });
    await writeAuditLog({
      actor,
      action: "media.uploaded",
      entityType: "media",
      entityId: inserted[0].id,
      description: `Image "${title ?? altText ?? file.name}" uploaded to the media library.`,
      metadata: { provider: stored.provider, folder, mimeType: stored.mimeType, size: stored.size },
    });
    revalidatePath("/admin/media");
    return `Image uploaded (${stored.provider === "vercel-blob" ? "Vercel Blob" : "local development storage"}).`;
  });
}

export async function updateMediaFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/media", async () => {
    const actor = await assertPermission(PERMISSIONS.MEDIA_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Media item is invalid.");
    const db = await getDb();
    const rows = await db.select().from(media).where(eq(media.id, id)).limit(1);
    if (!rows[0]) throw new AppError("NOT_FOUND", "Media item not found.");
    await db
      .update(media)
      .set({ altText: formText(formData, "altText").slice(0, 255), title: formNullable(formData, "title")?.slice(0, 160) ?? null })
      .where(eq(media.id, id));
    await writeAuditLog({ actor, action: "media.updated", entityType: "media", entityId: id, description: "Media details updated." });
    revalidatePath("/admin/media");
    return "Media details updated.";
  });
}

export async function deleteMediaFormAction(formData: FormData): Promise<never> {
  return completeAction("/admin/media", async () => {
    const actor = await assertPermission(PERMISSIONS.MEDIA_MANAGE);
    const id = formText(formData, "id");
    if (!isValidUuid(id)) throw new AppError("VALIDATION", "Media item is invalid.");
    const db = await getDb();
    const rows = await db.select().from(media).where(eq(media.id, id)).limit(1);
    const item = rows[0];
    if (!item) throw new AppError("NOT_FOUND", "Media item not found.");
    const usage = await getMediaUsage(id);
    if (usage.total > 0) {
      const summary = usage.usage.map((entry) => `${entry.count} ${entry.label}`).join(", ");
      throw new AppError("CONFLICT", `This image is still in use (${summary}). Replace those references before deleting it.`);
    }
    await deleteStoredFile(item.url);
    await db.delete(media).where(eq(media.id, id));
    await writeAuditLog({ actor, action: "media.deleted", entityType: "media", entityId: id, description: `Media item "${item.title ?? item.altText ?? item.url}" deleted.` });
    revalidatePath("/admin/media");
    return "Image deleted.";
  });
}
