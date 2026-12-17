import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { BookingSnapshot, CurrencyCode, QuoteLineItem } from "../../types/booking";
import type { TrustIndicator } from "../../types/domain";

/* ────────────────────────────── enums ────────────────────────────── */

export const userStatusEnum = pgEnum("user_status", ["active", "disabled", "pending"]);
export const contentStatusEnum = pgEnum("content_status", ["draft", "published", "archived"]);
export const bookingStatusEnum = pgEnum("booking_status", [
  "draft",
  "pending_review",
  "under_review",
  "quotation_sent",
  "awaiting_customer_response",
  "confirmed",
  "in_preparation",
  "completed",
  "cancelled",
  "rejected",
]);
export const bookingSourceEnum = pgEnum("booking_source", ["online", "manual"]);
export const quotationStatusEnum = pgEnum("quotation_status", [
  "draft",
  "sent",
  "accepted",
  "declined",
  "superseded",
]);
export const reviewStatusEnum = pgEnum("review_status", ["pending", "approved", "rejected"]);
export const enquiryStatusEnum = pgEnum("enquiry_status", [
  "new",
  "in_progress",
  "resolved",
  "closed",
]);
export const supportStatusEnum = pgEnum("support_status", [
  "open",
  "in_progress",
  "waiting_customer",
  "resolved",
  "closed",
]);
export const emailStatusEnum = pgEnum("email_status", ["sent", "failed", "skipped"]);
export const departureStatusEnum = pgEnum("departure_status", ["available", "unavailable"]);

/* ────────────────────────────── helpers ────────────────────────────── */

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

/* ────────────────────────────── auth & access ────────────────────────────── */

export const roles = pgTable("roles", {
  id: id(),
  name: varchar("name", { length: 50 }).notNull().unique(),
  label: varchar("label", { length: 100 }).notNull(),
  description: text("description"),
  createdAt: createdAt(),
});

export const permissions = pgTable("permissions", {
  id: id(),
  key: varchar("key", { length: 100 }).notNull().unique(),
  description: text("description").notNull(),
  createdAt: createdAt(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionId: uuid("permission_id")
      .notNull()
      .references(() => permissions.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionId] })],
);

export const users = pgTable(
  "users",
  {
    id: id(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    fullName: varchar("full_name", { length: 160 }).notNull(),
    phone: varchar("phone", { length: 40 }),
    country: varchar("country", { length: 100 }),
    avatarUrl: text("avatar_url"),
    status: userStatusEnum("status").notNull().default("pending"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("users_status_idx").on(t.status)],
);

export const userProfiles = pgTable("user_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  bio: text("bio"),
  emergencyContactName: varchar("emergency_contact_name", { length: 160 }),
  emergencyContactPhone: varchar("emergency_contact_phone", { length: 40 }),
  travelPreferences: jsonb("travel_preferences")
    .$type<{ interests?: string[]; pace?: string; dietary?: string }>()
    .notNull()
    .default({}),
  updatedAt: updatedAt(),
});

export const userRoles = pgTable(
  "user_roles",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    assignedBy: uuid("assigned_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.roleId] }),
    index("user_roles_role_idx").on(t.roleId),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    userAgent: text("user_agent"),
    ipAddress: varchar("ip_address", { length: 64 }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

export const emailVerificationTokens = pgTable(
  "email_verification_tokens",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("email_verification_user_idx").on(t.userId)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("password_reset_user_idx").on(t.userId)],
);

export const rateLimits = pgTable(
  "rate_limits",
  {
    id: id(),
    scope: varchar("scope", { length: 80 }).notNull(),
    identifier: varchar("identifier", { length: 255 }).notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull().default(0),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("rate_limits_scope_identifier_idx").on(t.scope, t.identifier)],
);

/* ────────────────────────────── media ────────────────────────────── */

export const media = pgTable(
  "media",
  {
    id: id(),
    url: text("url").notNull(),
    pathname: text("pathname"),
    altText: varchar("alt_text", { length: 255 }).notNull().default(""),
    title: varchar("title", { length: 160 }),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    size: integer("size").notNull().default(0),
    folder: varchar("folder", { length: 80 }).notNull().default("general"),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("media_folder_idx").on(t.folder)],
);

/* ────────────────────────────── destinations ────────────────────────────── */

export const destinations = pgTable(
  "destinations",
  {
    id: id(),
    name: varchar("name", { length: 180 }).notNull(),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    country: varchar("country", { length: 100 }).notNull(),
    region: varchar("region", { length: 140 }),
    shortDescription: text("short_description").notNull(),
    fullDescription: text("full_description").notNull(),
    bestTimeToVisit: varchar("best_time_to_visit", { length: 200 }),
    travelInfo: text("travel_info"),
    popularActivities: jsonb("popular_activities").$type<string[]>().notNull().default([]),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    featured: boolean("featured").notNull().default(false),
    status: contentStatusEnum("status").notNull().default("draft"),
    seoTitle: varchar("seo_title", { length: 180 }),
    seoDescription: varchar("seo_description", { length: 320 }),
    sortOrder: integer("sort_order").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("destinations_status_idx").on(t.status),
    index("destinations_featured_idx").on(t.featured),
    index("destinations_country_idx").on(t.country),
  ],
);

export const destinationGalleries = pgTable(
  "destination_galleries",
  {
    id: id(),
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => destinations.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "restrict" }),
    caption: varchar("caption", { length: 200 }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("destination_galleries_unique").on(t.destinationId, t.mediaId)],
);

export const destinationCategories = pgTable(
  "destination_categories",
  {
    id: id(),
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => destinations.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 60 }).notNull(),
  },
  (t) => [
    uniqueIndex("destination_categories_unique").on(t.destinationId, t.category),
    index("destination_categories_category_idx").on(t.category),
  ],
);

/* ────────────────────────────── packages ────────────────────────────── */

export const packages = pgTable(
  "packages",
  {
    id: id(),
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => destinations.id, { onDelete: "restrict" }),
    name: varchar("name", { length: 200 }).notNull(),
    slug: varchar("slug", { length: 200 }).notNull().unique(),
    shortDescription: text("short_description").notNull(),
    fullDescription: text("full_description").notNull(),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    durationDays: integer("duration_days").notNull(),
    durationNights: integer("duration_nights").notNull(),
    minTravellers: integer("min_travellers").notNull().default(1),
    maxTravellers: integer("max_travellers").notNull().default(12),
    departureInfo: text("departure_info"),
    accommodationDetails: text("accommodation_details"),
    transportationDetails: text("transportation_details"),
    guideInfo: text("guide_info"),
    activities: text("activities"),
    additionalInfo: text("additional_info"),
    importantNotes: text("important_notes"),
    preparationRequirements: text("preparation_requirements"),
    allowCustomDates: boolean("allow_custom_dates").notNull().default(true),
    featured: boolean("featured").notNull().default(false),
    status: contentStatusEnum("status").notNull().default("draft"),
    seoTitle: varchar("seo_title", { length: 180 }),
    seoDescription: varchar("seo_description", { length: 320 }),
    sortOrder: integer("sort_order").notNull().default(0),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("packages_status_idx").on(t.status),
    index("packages_destination_idx").on(t.destinationId),
    index("packages_featured_idx").on(t.featured),
  ],
);

export const packageCategories = pgTable(
  "package_categories",
  {
    id: id(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 60 }).notNull(),
  },
  (t) => [
    uniqueIndex("package_categories_unique").on(t.packageId, t.category),
    index("package_categories_category_idx").on(t.category),
  ],
);

export const packageImages = pgTable(
  "package_images",
  {
    id: id(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "restrict" }),
    caption: varchar("caption", { length: 200 }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("package_images_unique").on(t.packageId, t.mediaId)],
);

export const packageItineraries = pgTable(
  "package_itineraries",
  {
    id: id(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    dayNumber: integer("day_number").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    description: text("description").notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("package_itineraries_day_unique").on(t.packageId, t.dayNumber)],
);

export const packageInclusions = pgTable("package_inclusions", {
  id: id(),
  packageId: uuid("package_id")
    .notNull()
    .references(() => packages.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const packageExclusions = pgTable("package_exclusions", {
  id: id(),
  packageId: uuid("package_id")
    .notNull()
    .references(() => packages.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const packageDepartures = pgTable(
  "package_departures",
  {
    id: id(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    departureDate: date("departure_date", { mode: "string" }).notNull(),
    returnDate: date("return_date", { mode: "string" }).notNull(),
    capacity: integer("capacity").notNull().default(12),
    status: departureStatusEnum("status").notNull().default("available"),
    notes: varchar("notes", { length: 240 }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("package_departures_unique").on(t.packageId, t.departureDate),
    index("package_departures_date_idx").on(t.departureDate),
  ],
);

export const packageOptions = pgTable(
  "package_options",
  {
    id: id(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    category: varchar("category", { length: 40 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    description: text("description"),
    price: numeric("price", { precision: 14, scale: 2 }).notNull().default("0"),
    currency: varchar("currency", { length: 3 }).$type<CurrencyCode>().notNull().default("USD"),
    pricingUnit: varchar("pricing_unit", { length: 20 }).notNull().default("per_person"),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index("package_options_package_idx").on(t.packageId)],
);

export const packagePricing = pgTable(
  "package_pricing",
  {
    id: id(),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    currency: varchar("currency", { length: 3 }).$type<CurrencyCode>().notNull(),
    pricePerPerson: numeric("price_per_person", { precision: 14, scale: 2 }).notNull(),
    childPricePerPerson: numeric("child_price_per_person", { precision: 14, scale: 2 }),
    infantPricePerPerson: numeric("infant_price_per_person", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("package_pricing_package_currency_unique").on(t.packageId, t.currency)],
);

/* ────────────────────────────── blog & pages ────────────────────────────── */

export const blogCategories = pgTable("blog_categories", {
  id: id(),
  name: varchar("name", { length: 100 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  description: text("description"),
  createdAt: createdAt(),
});

export const blogPosts = pgTable(
  "blog_posts",
  {
    id: id(),
    title: varchar("title", { length: 220 }).notNull(),
    slug: varchar("slug", { length: 220 }).notNull().unique(),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(),
    coverMediaId: uuid("cover_media_id").references(() => media.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => blogCategories.id, { onDelete: "set null" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    status: contentStatusEnum("status").notNull().default("draft"),
    featured: boolean("featured").notNull().default(false),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    seoTitle: varchar("seo_title", { length: 180 }),
    seoDescription: varchar("seo_description", { length: 320 }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("blog_posts_status_idx").on(t.status)],
);

export const blogTags = pgTable("blog_tags", {
  id: id(),
  name: varchar("name", { length: 80 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull().unique(),
});

export const blogPostTags = pgTable(
  "blog_post_tags",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => blogPosts.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => blogTags.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.tagId] })],
);

export const pages = pgTable("pages", {
  id: id(),
  slug: varchar("slug", { length: 160 }).notNull().unique(),
  title: varchar("title", { length: 200 }).notNull(),
  content: text("content").notNull(),
  status: contentStatusEnum("status").notNull().default("draft"),
  seoTitle: varchar("seo_title", { length: 180 }),
  seoDescription: varchar("seo_description", { length: 320 }),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const homepageSections = pgTable("homepage_sections", {
  id: id(),
  sectionKey: varchar("section_key", { length: 80 }).notNull().unique(),
  eyebrow: varchar("eyebrow", { length: 160 }),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  body: text("body"),
  ctaLabel: varchar("cta_label", { length: 120 }),
  ctaUrl: varchar("cta_url", { length: 300 }),
  mediaId: uuid("media_id").references(() => media.id, { onDelete: "set null" }),
  content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}),
  isPublished: boolean("is_published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: updatedAt(),
});

export const siteSettings = pgTable("site_settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

export const testimonials = pgTable("testimonials", {
  id: id(),
  customerName: varchar("customer_name", { length: 160 }).notNull(),
  location: varchar("location", { length: 160 }),
  quote: text("quote").notNull(),
  rating: integer("rating").notNull().default(5),
  imageUrl: text("image_url"),
  destinationLabel: varchar("destination_label", { length: 160 }),
  packageId: uuid("package_id").references(() => packages.id, { onDelete: "set null" }),
  featured: boolean("featured").notNull().default(false),
  published: boolean("published").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ────────────────────────────── commercial settings ────────────────────────────── */

export const currencySettings = pgTable("currency_settings", {
  id: integer("id").primaryKey().default(1),
  defaultCurrency: varchar("default_currency", { length: 3 }).$type<CurrencyCode>().notNull().default("USD"),
  nprPerUsd: numeric("npr_per_usd", { precision: 14, scale: 6 }).notNull().default("134.5"),
  nprSymbol: varchar("npr_symbol", { length: 10 }).notNull().default("NPR"),
  usdSymbol: varchar("usd_symbol", { length: 10 }).notNull().default("$"),
  decimalPlaces: integer("decimal_places").notNull().default(2),
  roundingMode: varchar("rounding_mode", { length: 20 }).notNull().default("half_up"),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

/* ────────────────────────────── bookings ────────────────────────────── */

export const bookings = pgTable(
  "bookings",
  {
    id: id(),
    reference: varchar("reference", { length: 32 }).notNull().unique(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    source: bookingSourceEnum("source").notNull().default("online"),
    status: bookingStatusEnum("status").notNull().default("pending_review"),
    packageId: uuid("package_id").references(() => packages.id, { onDelete: "set null" }),
    destinationId: uuid("destination_id").references(() => destinations.id, { onDelete: "set null" }),
    departureId: uuid("departure_id").references(() => packageDepartures.id, { onDelete: "set null" }),
    leadName: varchar("lead_name", { length: 160 }).notNull(),
    leadEmail: varchar("lead_email", { length: 255 }).notNull(),
    leadPhone: varchar("lead_phone", { length: 40 }).notNull(),
    country: varchar("country", { length: 100 }).notNull(),
    emergencyContactName: varchar("emergency_contact_name", { length: 160 }),
    emergencyContactPhone: varchar("emergency_contact_phone", { length: 40 }),
    departureDate: date("departure_date", { mode: "string" }),
    returnDate: date("return_date", { mode: "string" }),
    dateFlexible: boolean("date_flexible").notNull().default(false),
    adults: integer("adults").notNull().default(1),
    children: integer("children").notNull().default(0),
    infants: integer("infants").notNull().default(0),
    currency: varchar("currency", { length: 3 }).$type<CurrencyCode>().notNull().default("USD"),
    baseCurrency: varchar("base_currency", { length: 3 }).$type<CurrencyCode>().notNull().default("USD"),
    exchangeRate: numeric("exchange_rate", { precision: 14, scale: 6 }).notNull().default("1"),
    baseSubtotal: numeric("base_subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
    baseOptionsTotal: numeric("base_options_total", { precision: 14, scale: 2 }).notNull().default("0"),
    baseTotal: numeric("base_total", { precision: 14, scale: 2 }).notNull().default("0"),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
    optionsTotal: numeric("options_total", { precision: 14, scale: 2 }).notNull().default("0"),
    total: numeric("total", { precision: 14, scale: 2 }).notNull().default("0"),
    isCustomQuote: boolean("is_custom_quote").notNull().default(false),
    specialRequests: text("special_requests"),
    snapshot: jsonb("snapshot").$type<BookingSnapshot>().notNull(),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("bookings_user_idx").on(t.userId),
    index("bookings_status_idx").on(t.status),
    index("bookings_package_idx").on(t.packageId),
    index("bookings_created_idx").on(t.createdAt),
    index("bookings_assigned_idx").on(t.assignedTo),
  ],
);

export const bookingTravellers = pgTable("booking_travellers", {
  id: id(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  travellerType: varchar("traveller_type", { length: 20 }).notNull(),
  label: varchar("label", { length: 80 }).notNull(),
  isLead: boolean("is_lead").notNull().default(false),
  createdAt: createdAt(),
});

export const bookingSelectedOptions = pgTable("booking_selected_options", {
  id: id(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  optionId: uuid("option_id").references(() => packageOptions.id, { onDelete: "set null" }),
  optionName: varchar("option_name", { length: 160 }).notNull(),
  optionCategory: varchar("option_category", { length: 40 }).notNull(),
  pricingUnit: varchar("pricing_unit", { length: 20 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  quantity: integer("quantity").notNull().default(1),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
});

export const bookingStatusHistory = pgTable(
  "booking_status_history",
  {
    id: id(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    fromStatus: varchar("from_status", { length: 40 }),
    toStatus: varchar("to_status", { length: 40 }).notNull(),
    changedBy: uuid("changed_by").references(() => users.id, { onDelete: "set null" }),
    note: text("note"),
    createdAt: createdAt(),
  },
  (t) => [index("booking_status_history_booking_idx").on(t.bookingId)],
);

export const quotations = pgTable(
  "quotations",
  {
    id: id(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    version: integer("version").notNull().default(1),
    currency: varchar("currency", { length: 3 }).$type<CurrencyCode>().notNull(),
    exchangeRate: numeric("exchange_rate", { precision: 14, scale: 6 }).notNull(),
    lineItems: jsonb("line_items").$type<QuoteLineItem[]>().notNull(),
    subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull(),
    total: numeric("total", { precision: 14, scale: 2 }).notNull(),
    notes: text("notes"),
    validUntil: date("valid_until", { mode: "string" }),
    status: quotationStatusEnum("status").notNull().default("draft"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("quotations_booking_idx").on(t.bookingId)],
);

export const bookingDocuments = pgTable("booking_documents", {
  id: id(),
  bookingId: uuid("booking_id")
    .notNull()
    .references(() => bookings.id, { onDelete: "cascade" }),
  uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
  name: varchar("name", { length: 200 }).notNull(),
  url: text("url").notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(),
  size: integer("size").notNull().default(0),
  kind: varchar("kind", { length: 40 }).notNull().default("other"),
  visibleToCustomer: boolean("visible_to_customer").notNull().default(true),
  createdAt: createdAt(),
});

export const bookingNotes = pgTable(
  "booking_notes",
  {
    id: id(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("booking_notes_booking_idx").on(t.bookingId)],
);

/* ────────────────────────────── reviews & saved items ────────────────────────────── */

export const reviews = pgTable(
  "reviews",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    packageId: uuid("package_id").references(() => packages.id, { onDelete: "set null" }),
    destinationId: uuid("destination_id").references(() => destinations.id, { onDelete: "set null" }),
    rating: integer("rating").notNull(),
    title: varchar("title", { length: 160 }).notNull(),
    body: text("body").notNull(),
    status: reviewStatusEnum("status").notNull().default("pending"),
    featured: boolean("featured").notNull().default(false),
    moderatedBy: uuid("moderated_by").references(() => users.id, { onDelete: "set null" }),
    moderatedAt: timestamp("moderated_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("reviews_booking_unique").on(t.bookingId),
    index("reviews_status_idx").on(t.status),
  ],
);

export const savedDestinations = pgTable(
  "saved_destinations",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => destinations.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.destinationId] })],
);

export const savedPackages = pgTable(
  "saved_packages",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    packageId: uuid("package_id")
      .notNull()
      .references(() => packages.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.packageId] })],
);

/* ────────────────────────────── enquiries & support ────────────────────────────── */

export const enquiries = pgTable(
  "enquiries",
  {
    id: id(),
    name: varchar("name", { length: 160 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    phone: varchar("phone", { length: 40 }),
    subject: varchar("subject", { length: 200 }).notNull(),
    message: text("message").notNull(),
    destinationId: uuid("destination_id").references(() => destinations.id, { onDelete: "set null" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    status: enquiryStatusEnum("status").notNull().default("new"),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("enquiries_status_idx").on(t.status)],
);

export const enquiryNotes = pgTable("enquiry_notes", {
  id: id(),
  enquiryId: uuid("enquiry_id")
    .notNull()
    .references(() => enquiries.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: createdAt(),
});

export const supportTickets = pgTable(
  "support_tickets",
  {
    id: id(),
    ticketNumber: varchar("ticket_number", { length: 32 }).notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    bookingId: uuid("booking_id").references(() => bookings.id, { onDelete: "set null" }),
    subject: varchar("subject", { length: 200 }).notNull(),
    category: varchar("category", { length: 60 }).notNull().default("general"),
    priority: varchar("priority", { length: 20 }).notNull().default("normal"),
    status: supportStatusEnum("status").notNull().default("open"),
    assignedTo: uuid("assigned_to").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("support_tickets_user_idx").on(t.userId), index("support_tickets_status_idx").on(t.status)],
);

export const supportMessages = pgTable(
  "support_messages",
  {
    id: id(),
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => supportTickets.id, { onDelete: "cascade" }),
    senderId: uuid("sender_id").references(() => users.id, { onDelete: "set null" }),
    body: text("body").notNull(),
    isInternal: boolean("is_internal").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("support_messages_ticket_idx").on(t.ticketId)],
);

/* ────────────────────────────── notifications & audit ────────────────────────────── */

export const notifications = pgTable(
  "notifications",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 80 }).notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    body: text("body").notNull(),
    link: varchar("link", { length: 300 }),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId), index("notifications_read_idx").on(t.readAt)],
);

export const emailDeliveries = pgTable("email_deliveries", {
  id: id(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  toEmail: varchar("to_email", { length: 255 }).notNull(),
  template: varchar("template", { length: 80 }).notNull(),
  subject: varchar("subject", { length: 240 }).notNull(),
  status: emailStatusEnum("status").notNull(),
  provider: varchar("provider", { length: 40 }).notNull().default("resend"),
  providerMessageId: varchar("provider_message_id", { length: 160 }),
  error: text("error"),
  createdAt: createdAt(),
});

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: id(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    actorEmail: varchar("actor_email", { length: 255 }),
    action: varchar("action", { length: 100 }).notNull(),
    entityType: varchar("entity_type", { length: 80 }).notNull(),
    entityId: varchar("entity_id", { length: 100 }),
    description: text("description").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: varchar("ip_address", { length: 64 }),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_logs_created_idx").on(t.createdAt),
    index("audit_logs_user_idx").on(t.userId),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
  ],
);

export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: id(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  status: varchar("status", { length: 20 }).notNull().default("subscribed"),
  createdAt: createdAt(),
});

/* ────────────────────────────── relations (for convenience) ────────────────────────────── */

export const usersRelations = relations(users, ({ many, one }) => ({
  roles: many(userRoles),
  profile: one(userProfiles),
  bookings: many(bookings),
}));

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, { fields: [userRoles.userId], references: [users.id] }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

export const destinationsRelations = relations(destinations, ({ many, one }) => ({
  coverMedia: one(media, { fields: [destinations.coverMediaId], references: [media.id] }),
  packages: many(packages),
}));

export const packagesRelations = relations(packages, ({ many, one }) => ({
  destination: one(destinations, { fields: [packages.destinationId], references: [destinations.id] }),
  coverMedia: one(media, { fields: [packages.coverMediaId], references: [media.id] }),
  categories: many(packageCategories),
  itineraries: many(packageItineraries),
  options: many(packageOptions),
  pricing: many(packagePricing),
  departures: many(packageDepartures),
}));

export const bookingsRelations = relations(bookings, ({ many, one }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  package: one(packages, { fields: [bookings.packageId], references: [packages.id] }),
  destination: one(destinations, { fields: [bookings.destinationId], references: [destinations.id] }),
  history: many(bookingStatusHistory),
  quotations: many(quotations),
  documents: many(bookingDocuments),
  notes: many(bookingNotes),
}));

export type User = typeof users.$inferSelect;
export type Role = typeof roles.$inferSelect;
export type Destination = typeof destinations.$inferSelect;
export type Package = typeof packages.$inferSelect;
export type Booking = typeof bookings.$inferSelect;
export type BlogPost = typeof blogPosts.$inferSelect;
export type MediaItem = typeof media.$inferSelect;
export type TrustContent = TrustIndicator;
