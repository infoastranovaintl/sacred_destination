import { and, asc, desc, eq, gte, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/db";
import {
  blogCategories,
  blogPostTags,
  blogPosts,
  blogTags,
  bookingSelectedOptions,
  destinations,
  destinationCategories,
  destinationGalleries,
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
  reviews,
  testimonials,
} from "@/db/schema";
import { resolveDisplayPrice, type DisplayPrice, type PricingDisplayRow } from "@/lib/pricing/display";
import type { CurrencySettingsValues } from "@/lib/currency";
import type { CurrencyCode } from "@/types/booking";
import type { TrustIndicator } from "@/types/domain";
import { getCurrencySettings } from "@/server/services/settings-service";

export type PackageCardData = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  featured: boolean;
  status: "draft" | "published" | "archived";
  destination: { id: string; name: string; country: string; slug: string };
  coverUrl: string;
  coverAlt: string;
  durationDays: number;
  durationNights: number;
  minTravellers: number;
  maxTravellers: number;
  allowCustomDates: boolean;
  categories: string[];
  price: DisplayPrice | null;
  rating: { average: number; count: number } | null;
};

export type DestinationCardData = {
  id: string;
  name: string;
  slug: string;
  country: string;
  region: string | null;
  shortDescription: string;
  featured: boolean;
  coverUrl: string;
  coverAlt: string;
  categories: string[];
  packageCount: number;
};

const FALLBACK_IMAGE = "/images/seed/hero.jpg";

async function getRatingMap(): Promise<Map<string, { average: number; count: number }>> {
  const db = await getDb();
  const rows = await db
    .select({
      packageId: reviews.packageId,
      average: sql<string>`avg(${reviews.rating})`,
      count: sql<number>`count(*)::int`,
    })
    .from(reviews)
    .where(eq(reviews.status, "approved"))
    .groupBy(reviews.packageId);
  const map = new Map<string, { average: number; count: number }>();
  for (const row of rows) {
    if (row.packageId) {
      map.set(row.packageId, { average: Math.round(Number(row.average) * 10) / 10, count: Number(row.count) });
    }
  }
  return map;
}

async function attachPackageCardData(
  rows: Array<{
    pkg: typeof packages.$inferSelect;
    destination: { id: string; name: string; country: string; slug: string };
    coverUrl: string | null;
    coverAlt: string | null;
  }>,
  settings: CurrencySettingsValues,
): Promise<PackageCardData[]> {
  if (!rows.length) return [];
  const db = await getDb();
  const ids = rows.map((row) => row.pkg.id);
  const [categoryRows, pricingRows, ratingMap] = await Promise.all([
    db.select().from(packageCategories).where(inArray(packageCategories.packageId, ids)),
    db.select().from(packagePricing).where(inArray(packagePricing.packageId, ids)),
    getRatingMap(),
  ]);

  return rows.map(({ pkg, destination, coverUrl, coverAlt }) => {
    const pricing: PricingDisplayRow[] = pricingRows
      .filter((row) => row.packageId === pkg.id)
      .map((row) => ({
        currency: row.currency,
        pricePerPerson: row.pricePerPerson,
        childPricePerPerson: row.childPricePerPerson,
        infantPricePerPerson: row.infantPricePerPerson,
        isActive: row.isActive,
      }));
    return {
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      shortDescription: pkg.shortDescription,
      featured: pkg.featured,
      status: pkg.status,
      destination,
      coverUrl: coverUrl ?? FALLBACK_IMAGE,
      coverAlt: coverAlt ?? pkg.name,
      durationDays: pkg.durationDays,
      durationNights: pkg.durationNights,
      minTravellers: pkg.minTravellers,
      maxTravellers: pkg.maxTravellers,
      allowCustomDates: pkg.allowCustomDates,
      categories: categoryRows.filter((row) => row.packageId === pkg.id).map((row) => row.category),
      price: resolveDisplayPrice(pricing, settings.defaultCurrency, settings),
      rating: ratingMap.get(pkg.id) ?? null,
    };
  });
}

export type PackageSearchFilters = {
  q?: string;
  destinationId?: string;
  category?: string;
  travellers?: number;
  date?: string;
  page?: number;
  perPage?: number;
  includeDrafts?: boolean;
};

export async function searchPublishedPackages(filters: PackageSearchFilters = {}): Promise<{
  items: PackageCardData[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}> {
  const db = await getDb();
  const settings = await getCurrencySettings();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(24, Math.max(1, filters.perPage ?? 9));
  const conditions: SQL[] = [eq(packages.status, "published"), eq(destinations.status, "published")];

  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(
      or(
        ilike(packages.name, pattern),
        ilike(packages.shortDescription, pattern),
        ilike(destinations.name, pattern),
        ilike(destinations.country, pattern),
      ) as SQL,
    );
  }
  if (filters.destinationId) conditions.push(eq(packages.destinationId, filters.destinationId));
  if (filters.category) {
    conditions.push(
      inArray(
        packages.id,
        db
          .select({ id: packageCategories.packageId })
          .from(packageCategories)
          .where(eq(packageCategories.category, filters.category)),
      ),
    );
  }
  if (filters.travellers && filters.travellers > 0) {
    conditions.push(gte(packages.maxTravellers, filters.travellers));
  }
  if (filters.date && /^\d{4}-\d{2}-\d{2}$/.test(filters.date)) {
    conditions.push(
      or(
        eq(packages.allowCustomDates, true),
        inArray(
          packages.id,
          db
            .select({ id: packageDepartures.packageId })
            .from(packageDepartures)
            .where(and(eq(packageDepartures.status, "available"), gte(packageDepartures.departureDate, filters.date))),
        ),
      ) as SQL,
    );
  }

  const where = and(...conditions);
  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(packages)
    .innerJoin(destinations, eq(destinations.id, packages.destinationId))
    .where(where);
  const total = Number(countRows[0]?.count ?? 0);

  const rows = await db
    .select({
      pkg: packages,
      destination: {
        id: destinations.id,
        name: destinations.name,
        country: destinations.country,
        slug: destinations.slug,
      },
      coverUrl: media.url,
      coverAlt: media.altText,
    })
    .from(packages)
    .innerJoin(destinations, eq(destinations.id, packages.destinationId))
    .leftJoin(media, eq(media.id, packages.coverMediaId))
    .where(where)
    .orderBy(desc(packages.featured), asc(packages.sortOrder), asc(packages.name))
    .limit(perPage)
    .offset((page - 1) * perPage);

  const items = await attachPackageCardData(rows, settings);
  return { items, total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getPackageDetailBySlug(slug: string) {
  const db = await getDb();
  const settings = await getCurrencySettings();
  const rows = await db
    .select({
      pkg: packages,
      destination: destinations,
      coverUrl: media.url,
      coverAlt: media.altText,
    })
    .from(packages)
    .innerJoin(destinations, eq(destinations.id, packages.destinationId))
    .leftJoin(media, eq(media.id, packages.coverMediaId))
    .where(eq(packages.slug, slug))
    .limit(1);
  const row = rows[0];
  if (!row || row.pkg.status !== "published" || row.destination.status !== "published") return null;

  const packageId = row.pkg.id;
  const [galleryRows, categoryRows, itineraryRows, inclusionRows, exclusionRows, departureRows, optionRows, pricingRows, ratingMap] = await Promise.all([
    db
      .select({ image: packageImages, media })
      .from(packageImages)
      .innerJoin(media, eq(media.id, packageImages.mediaId))
      .where(eq(packageImages.packageId, packageId))
      .orderBy(asc(packageImages.sortOrder)),
    db.select().from(packageCategories).where(eq(packageCategories.packageId, packageId)),
    db.select().from(packageItineraries).where(eq(packageItineraries.packageId, packageId)).orderBy(asc(packageItineraries.dayNumber)),
    db.select().from(packageInclusions).where(eq(packageInclusions.packageId, packageId)).orderBy(asc(packageInclusions.sortOrder)),
    db.select().from(packageExclusions).where(eq(packageExclusions.packageId, packageId)).orderBy(asc(packageExclusions.sortOrder)),
    db.select().from(packageDepartures).where(eq(packageDepartures.packageId, packageId)).orderBy(asc(packageDepartures.departureDate)),
    db.select().from(packageOptions).where(and(eq(packageOptions.packageId, packageId), eq(packageOptions.isActive, true))).orderBy(asc(packageOptions.sortOrder)),
    db.select().from(packagePricing).where(eq(packagePricing.packageId, packageId)),
    getRatingMap(),
  ]);

  return {
    pkg: row.pkg,
    destination: row.destination,
    coverUrl: row.coverUrl ?? FALLBACK_IMAGE,
    coverAlt: row.coverAlt ?? row.pkg.name,
    gallery: galleryRows,
    categories: categoryRows.map((c) => c.category),
    itinerary: itineraryRows,
    inclusions: inclusionRows,
    exclusions: exclusionRows,
    departures: departureRows,
    options: optionRows,
    pricing: pricingRows.map((p) => ({
      currency: p.currency,
      pricePerPerson: p.pricePerPerson,
      childPricePerPerson: p.childPricePerPerson,
      infantPricePerPerson: p.infantPricePerPerson,
      isActive: p.isActive,
    })),
    rating: ratingMap.get(packageId) ?? null,
    currencySettings: settings,
  };
}

export type PlannerPackage = {
  id: string;
  slug: string;
  name: string;
  destinationId: string;
  destinationName: string;
  destinationSlug: string;
  summary: string;
  durationDays: number;
  durationNights: number;
  minTravellers: number;
  maxTravellers: number;
  allowCustomDates: boolean;
  coverUrl: string;
  pricing: Array<{ currency: CurrencyCode; pricePerPerson: string; childPricePerPerson: string | null; infantPricePerPerson: string; isActive: boolean }>;
  options: Array<{ id: string; category: string; name: string; description: string | null; price: string; currency: CurrencyCode; pricingUnit: string; sortOrder: number }>;
  departures: Array<{ id: string; departureDate: string; returnDate: string; capacity: number; status: "available" | "unavailable"; notes: string | null }>;
};

export type PlannerData = {
  destinations: Array<{ id: string; name: string; slug: string; country: string; region: string | null; shortDescription: string; coverUrl: string }>;
  packages: PlannerPackage[];
};

export async function getPlannerData(): Promise<PlannerData> {
  const db = await getDb();
  const [destRows, pkgRows] = await Promise.all([
    db
      .select({
        id: destinations.id,
        name: destinations.name,
        slug: destinations.slug,
        country: destinations.country,
        region: destinations.region,
        shortDescription: destinations.shortDescription,
        coverUrl: media.url,
      })
      .from(destinations)
      .leftJoin(media, eq(media.id, destinations.coverMediaId))
      .where(eq(destinations.status, "published"))
      .orderBy(asc(destinations.sortOrder)),
    db
      .select({
        pkg: packages,
        destination: { id: destinations.id, name: destinations.name, slug: destinations.slug },
        coverUrl: media.url,
      })
      .from(packages)
      .innerJoin(destinations, eq(destinations.id, packages.destinationId))
      .leftJoin(media, eq(media.id, packages.coverMediaId))
      .where(and(eq(packages.status, "published"), eq(destinations.status, "published")))
      .orderBy(desc(packages.featured), asc(packages.sortOrder)),
  ]);

  const ids = pkgRows.map((row) => row.pkg.id);
  const [pricingRows, optionRows, departureRows] = await Promise.all([
    ids.length ? db.select().from(packagePricing).where(inArray(packagePricing.packageId, ids)) : [],
    ids.length
      ? db
          .select()
          .from(packageOptions)
          .where(and(inArray(packageOptions.packageId, ids), eq(packageOptions.isActive, true)))
          .orderBy(asc(packageOptions.sortOrder))
      : [],
    ids.length
      ? db.select().from(packageDepartures).where(inArray(packageDepartures.packageId, ids)).orderBy(asc(packageDepartures.departureDate))
      : [],
  ]);

  return {
    destinations: destRows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      country: row.country,
      region: row.region,
      shortDescription: row.shortDescription,
      coverUrl: row.coverUrl ?? FALLBACK_IMAGE,
    })),
    packages: pkgRows.map(({ pkg, destination, coverUrl }) => ({
      id: pkg.id,
      slug: pkg.slug,
      name: pkg.name,
      destinationId: destination.id,
      destinationName: destination.name,
      destinationSlug: destination.slug,
      summary: pkg.shortDescription,
      durationDays: pkg.durationDays,
      durationNights: pkg.durationNights,
      minTravellers: pkg.minTravellers,
      maxTravellers: pkg.maxTravellers,
      allowCustomDates: pkg.allowCustomDates,
      coverUrl: coverUrl ?? FALLBACK_IMAGE,
      pricing: pricingRows
        .filter((p) => p.packageId === pkg.id)
        .map((p) => ({
          currency: p.currency,
          pricePerPerson: p.pricePerPerson,
          childPricePerPerson: p.childPricePerPerson,
          infantPricePerPerson: p.infantPricePerPerson,
          isActive: p.isActive,
        })),
      options: optionRows
        .filter((o) => o.packageId === pkg.id)
        .map((o) => ({
          id: o.id,
          category: o.category,
          name: o.name,
          description: o.description,
          price: o.price,
          currency: o.currency,
          pricingUnit: o.pricingUnit,
          sortOrder: o.sortOrder,
        })),
      departures: departureRows
        .filter((d) => d.packageId === pkg.id)
        .map((d) => ({
          id: d.id,
          departureDate: d.departureDate,
          returnDate: d.returnDate,
          capacity: d.capacity,
          status: d.status,
          notes: d.notes,
        })),
    })),
  };
}

export async function searchPublishedDestinations(filters: {
  q?: string;
  country?: string;
  category?: string;
  page?: number;
  perPage?: number;
} = {}): Promise<{
  items: DestinationCardData[];
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}> {
  const db = await getDb();
  const page = Math.max(1, filters.page ?? 1);
  const perPage = Math.min(24, Math.max(1, filters.perPage ?? 9));
  const conditions: SQL[] = [eq(destinations.status, "published")];
  if (filters.q?.trim()) {
    const pattern = `%${filters.q.trim().replace(/[%_]/g, "")}%`;
    conditions.push(
      or(
        ilike(destinations.name, pattern),
        ilike(destinations.country, pattern),
        ilike(destinations.region, pattern),
        ilike(destinations.shortDescription, pattern),
      ) as SQL,
    );
  }
  if (filters.country) conditions.push(eq(destinations.country, filters.country));
  if (filters.category) {
    conditions.push(
      inArray(
        destinations.id,
        db
          .select({ id: destinationCategories.destinationId })
          .from(destinationCategories)
          .where(eq(destinationCategories.category, filters.category)),
      ),
    );
  }
  const where = and(...conditions);
  const countRows = await db.select({ count: sql<number>`count(*)::int` }).from(destinations).where(where);
  const total = Number(countRows[0]?.count ?? 0);

  const rows = await db
    .select({
      dest: destinations,
      coverUrl: media.url,
      coverAlt: media.altText,
    })
    .from(destinations)
    .leftJoin(media, eq(media.id, destinations.coverMediaId))
    .where(where)
    .orderBy(desc(destinations.featured), asc(destinations.sortOrder), asc(destinations.name))
    .limit(perPage)
    .offset((page - 1) * perPage);

  const ids = rows.map((row) => row.dest.id);
  const [categoryRows, packageCountRows] = await Promise.all([
    ids.length ? db.select().from(destinationCategories).where(inArray(destinationCategories.destinationId, ids)) : [],
    ids.length
      ? db
          .select({ destinationId: packages.destinationId, count: sql<number>`count(*)::int` })
          .from(packages)
          .where(and(eq(packages.status, "published"), inArray(packages.destinationId, ids)))
          .groupBy(packages.destinationId)
      : [],
  ]);

  const items: DestinationCardData[] = rows.map(({ dest, coverUrl, coverAlt }) => ({
    id: dest.id,
    name: dest.name,
    slug: dest.slug,
    country: dest.country,
    region: dest.region,
    shortDescription: dest.shortDescription,
    featured: dest.featured,
    coverUrl: coverUrl ?? FALLBACK_IMAGE,
    coverAlt: coverAlt ?? dest.name,
    categories: categoryRows.filter((row) => row.destinationId === dest.id).map((row) => row.category),
    packageCount: Number(packageCountRows.find((row) => row.destinationId === dest.id)?.count ?? 0),
  }));

  return { items, total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getFeaturedDestinations(limit = 6): Promise<DestinationCardData[]> {
  const result = await searchPublishedDestinations({ page: 1, perPage: 24 });
  return result.items.filter((item) => item.featured).slice(0, limit);
}

export async function getDestinationFilterOptions(): Promise<{ countries: string[] }> {
  const db = await getDb();
  const rows = await db
    .selectDistinct({ country: destinations.country })
    .from(destinations)
    .where(eq(destinations.status, "published"))
    .orderBy(asc(destinations.country));
  return { countries: rows.map((row) => row.country) };
}

export async function getDestinationDetailBySlug(slug: string) {
  const db = await getDb();
  const rows = await db
    .select({ dest: destinations, coverUrl: media.url, coverAlt: media.altText })
    .from(destinations)
    .leftJoin(media, eq(media.id, destinations.coverMediaId))
    .where(eq(destinations.slug, slug))
    .limit(1);
  const row = rows[0];
  if (!row || row.dest.status !== "published") return null;

  const [galleryRows, categoryRows, packageResults] = await Promise.all([
    db
      .select({ gallery: destinationGalleries, media })
      .from(destinationGalleries)
      .innerJoin(media, eq(media.id, destinationGalleries.mediaId))
      .where(eq(destinationGalleries.destinationId, row.dest.id))
      .orderBy(asc(destinationGalleries.sortOrder)),
    db.select().from(destinationCategories).where(eq(destinationCategories.destinationId, row.dest.id)),
    searchPublishedPackages({ destinationId: row.dest.id, perPage: 6 }),
  ]);

  return {
    destination: row.dest,
    coverUrl: row.coverUrl ?? FALLBACK_IMAGE,
    coverAlt: row.coverAlt ?? row.dest.name,
    gallery: galleryRows,
    categories: categoryRows.map((c) => c.category),
    packages: packageResults.items,
  };
}

export async function getPublishedDestinationsForSelect() {
  const db = await getDb();
  return db
    .select({ id: destinations.id, name: destinations.name, country: destinations.country, slug: destinations.slug })
    .from(destinations)
    .where(eq(destinations.status, "published"))
    .orderBy(asc(destinations.sortOrder));
}

/* ────────────────────────────── blog ────────────────────────────── */

export type BlogCardData = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverUrl: string;
  coverAlt: string;
  publishedAt: Date | null;
  category: { name: string; slug: string } | null;
  authorName: string | null;
  tags: Array<{ name: string; slug: string }>;
  featured: boolean;
};

async function attachTags(posts: Array<{ id: string }>): Promise<Map<string, Array<{ name: string; slug: string }>>> {
  if (!posts.length) return new Map();
  const db = await getDb();
  const rows = await db
    .select({ postId: blogPostTags.postId, name: blogTags.name, slug: blogTags.slug })
    .from(blogPostTags)
    .innerJoin(blogTags, eq(blogTags.id, blogPostTags.tagId))
    .where(inArray(blogPostTags.postId, posts.map((post) => post.id)));
  const map = new Map<string, Array<{ name: string; slug: string }>>();
  for (const row of rows) {
    const list = map.get(row.postId) ?? [];
    list.push({ name: row.name, slug: row.slug });
    map.set(row.postId, list);
  }
  return map;
}

export async function getPublishedBlogPosts(filters: { categorySlug?: string; limit?: number; page?: number; perPage?: number } = {}): Promise<{
  items: BlogCardData[];
  total: number;
  totalPages: number;
  page: number;
}> {
  const db = await getDb();
  const limit = filters.limit;
  const page = Math.max(1, filters.page ?? 1);
  const perPage = limit ?? Math.min(12, Math.max(1, filters.perPage ?? 7));
  const conditions: SQL[] = [eq(blogPosts.status, "published")];
  if (filters.categorySlug) {
    const cat = await db.select().from(blogCategories).where(eq(blogCategories.slug, filters.categorySlug)).limit(1);
    if (!cat[0]) return { items: [], total: 0, totalPages: 1, page: 1 };
    conditions.push(eq(blogPosts.categoryId, cat[0].id));
  }
  const where = and(...conditions);
  const countRows = await db.select({ count: sql<number>`count(*)::int` }).from(blogPosts).where(where);
  const total = Number(countRows[0]?.count ?? 0);
  const rows = await db
    .select({
      post: blogPosts,
      coverUrl: media.url,
      coverAlt: media.altText,
      categoryName: blogCategories.name,
      categorySlug: blogCategories.slug,
      authorName: sql<string | null>`(select full_name from users where users.id = ${blogPosts.authorId})`,
    })
    .from(blogPosts)
    .leftJoin(media, eq(media.id, blogPosts.coverMediaId))
    .leftJoin(blogCategories, eq(blogCategories.id, blogPosts.categoryId))
    .where(where)
    .orderBy(desc(blogPosts.featured), desc(blogPosts.publishedAt), desc(blogPosts.createdAt))
    .limit(perPage)
    .offset((page - 1) * perPage);

  const tagMap = await attachTags(rows.map((row) => ({ id: row.post.id })));
  return {
    items: rows.map(({ post, coverUrl, coverAlt, categoryName, categorySlug, authorName }) => ({
      id: post.id,
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      coverUrl: coverUrl ?? FALLBACK_IMAGE,
      coverAlt: coverAlt ?? post.title,
      publishedAt: post.publishedAt,
      category: categoryName && categorySlug ? { name: categoryName, slug: categorySlug } : null,
      authorName: authorName ?? null,
      tags: tagMap.get(post.id) ?? [],
      featured: post.featured,
    })),
    total,
    totalPages: limit ? 1 : Math.max(1, Math.ceil(total / perPage)),
    page,
  };
}

export async function getBlogCategories() {
  const db = await getDb();
  return db.select().from(blogCategories).orderBy(asc(blogCategories.name));
}

export async function getBlogPostBySlug(slug: string) {
  const db = await getDb();
  const rows = await db
    .select({
      post: blogPosts,
      coverUrl: media.url,
      coverAlt: media.altText,
      categoryName: blogCategories.name,
      categorySlug: blogCategories.slug,
      authorName: sql<string | null>`(select full_name from users where users.id = ${blogPosts.authorId})`,
      authorAvatar: sql<string | null>`(select avatar_url from users where users.id = ${blogPosts.authorId})`,
    })
    .from(blogPosts)
    .leftJoin(media, eq(media.id, blogPosts.coverMediaId))
    .leftJoin(blogCategories, eq(blogCategories.id, blogPosts.categoryId))
    .where(eq(blogPosts.slug, slug))
    .limit(1);
  const row = rows[0];
  if (!row || row.post.status !== "published") return null;
  const tagMap = await attachTags([{ id: row.post.id }]);
  return {
    ...row,
    tags: tagMap.get(row.post.id) ?? [],
    coverUrl: row.coverUrl ?? FALLBACK_IMAGE,
  };
}

/* ────────────────────────────── reviews & testimonials ────────────────────────────── */

export type PublicTestimonial = {
  id: string;
  customerName: string;
  location: string | null;
  quote: string;
  rating: number;
  imageUrl: string | null;
  destinationLabel: string | null;
  source: "curated" | "review";
};

export async function getPublishedTestimonials(limit = 4): Promise<PublicTestimonial[]> {
  const db = await getDb();

  const [curatedRows, reviewRows] = await Promise.all([
    db
      .select()
      .from(testimonials)
      .where(and(eq(testimonials.published, true), eq(testimonials.featured, true)))
      .orderBy(asc(testimonials.sortOrder))
      .limit(limit),
    db
      .select({
        review: reviews,
        userName: sql<string>`(select full_name from users where users.id = ${reviews.userId})`,
        userAvatar: sql<string | null>`(select avatar_url from users where users.id = ${reviews.userId})`,
        packageName: packages.name,
        destName: destinations.name,
        destCountry: destinations.country,
      })
      .from(reviews)
      .leftJoin(packages, eq(packages.id, reviews.packageId))
      .leftJoin(destinations, eq(destinations.id, reviews.destinationId))
      .where(and(eq(reviews.status, "approved"), eq(reviews.featured, true)))
      .orderBy(desc(reviews.moderatedAt), desc(reviews.createdAt))
      .limit(limit),
  ]);

  const merged: PublicTestimonial[] = [
    ...reviewRows.map((row) => ({
      id: `review-${row.review.id}`,
      customerName: row.userName || "Sacred Destination traveller",
      location: null,
      quote: row.review.body,
      rating: row.review.rating,
      imageUrl: row.userAvatar,
      destinationLabel: row.packageName
        ? `${row.packageName}${row.destCountry ? ` · ${row.destCountry}` : ""}`
        : row.destName && row.destCountry
          ? `${row.destName}, ${row.destCountry}`
          : null,
      source: "review" as const,
    })),
    ...curatedRows.map((row) => ({
      id: `curated-${row.id}`,
      customerName: row.customerName,
      location: row.location,
      quote: row.quote,
      rating: row.rating,
      imageUrl: row.imageUrl,
      destinationLabel: row.destinationLabel,
      source: "curated" as const,
    })),
  ];

  // Deduplicate by customer + quote and interleave review stories first.
  const seen = new Set<string>();
  return merged
    .filter((item) => {
      const key = `${item.customerName}|${item.quote}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

/* ────────────────────────────── homepage extras ────────────────────────────── */

export async function getPackageCategoryFacets(limit?: number) {
  const db = await getDb();
  const rows = await db
    .select({ category: packageCategories.category, count: sql<number>`count(distinct ${packageCategories.packageId})::int` })
    .from(packageCategories)
    .innerJoin(packages, eq(packages.id, packageCategories.packageId))
    .where(eq(packages.status, "published"))
    .groupBy(packageCategories.category);
  const map = new Map(rows.map((row) => [row.category, Number(row.count)]));
  const ordered = ["Couples", "Family", "Solo", "Adventure", "Cultural", "Luxury", "Trekking"];
  return ordered.slice(0, limit ?? ordered.length).map((category) => ({ category, count: map.get(category) ?? 0 }));
}

export async function getDestinationPackageFacetsForPlannerTypes() {
  // Kept for type-friendly imports from server modules.
  return { bookingSelectedOptions };
}

// Ensure tree-shaking doesn't complain about the type-only helper table import.
export type { TrustIndicator };
