import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { currencySettings, homepageSections, siteSettings } from "@/db/schema";
import { DEFAULT_CURRENCY_SETTINGS, type CurrencySettingsValues } from "@/lib/currency";
import type { SiteSettingsMap } from "@/types/domain";

export const DEFAULT_SITE_SETTINGS: SiteSettingsMap = {
  brandName: "Sacred Destination",
  tagline: "Journeys with meaning, planned with care.",
  contactEmail: "hello@sacreddestination.com",
  contactPhone: "+977 1 555 0147",
  contactAddress: "Jhamsikhel, Lalitpur, Kathmandu Valley, Nepal",
  footerIntro:
    "A boutique travel agency planning thoughtful journeys across the Himalaya, Asia and beyond. We handle the details so you can be present for the moments that matter.",
  instagramUrl: "https://instagram.com/sacreddestination",
  facebookUrl: "https://facebook.com/sacreddestination",
  pinterestUrl: "https://pinterest.com/sacreddestination",
  linkedinUrl: "https://linkedin.com/company/sacreddestination",
  newsletterTitle: "Letters from the road",
  newsletterDescription: "One thoughtful email a month: new journeys, seasonal notes and practical travel advice.",
  currencyNote: "Quotations are estimates until reviewed by our travel team.",
};

export async function getCurrencySettings(): Promise<CurrencySettingsValues> {
  const db = await getDb();
  const rows = await db.select().from(currencySettings).where(eq(currencySettings.id, 1)).limit(1);
  const row = rows[0];
  if (!row) return DEFAULT_CURRENCY_SETTINGS;
  return {
    defaultCurrency: row.defaultCurrency,
    nprPerUsd: row.nprPerUsd,
    nprSymbol: row.nprSymbol,
    usdSymbol: row.usdSymbol,
    decimalPlaces: row.decimalPlaces,
    roundingMode: row.roundingMode,
  };
}

export async function getSiteSettings(): Promise<SiteSettingsMap> {
  const db = await getDb();
  const rows = await db.select().from(siteSettings);
  const merged: Record<string, unknown> = { ...DEFAULT_SITE_SETTINGS };
  for (const row of rows) {
    if (typeof row.value === "string") merged[row.key] = row.value;
    else if (row.value && typeof row.value === "object" && "value" in (row.value as Record<string, unknown>)) {
      merged[row.key] = (row.value as { value: unknown }).value;
    }
  }
  return merged as SiteSettingsMap;
}

export type HomepageSectionRow = typeof homepageSections.$inferSelect;

export async function getHomepageSections(): Promise<Record<string, HomepageSectionRow>> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(homepageSections)
    .where(eq(homepageSections.isPublished, true))
    .orderBy(asc(homepageSections.sortOrder));
  return Object.fromEntries(rows.map((row) => [row.sectionKey, row]));
}

export async function getAllHomepageSections(): Promise<Record<string, HomepageSectionRow>> {
  const db = await getDb();
  const rows = await db.select().from(homepageSections).orderBy(asc(homepageSections.sortOrder));
  return Object.fromEntries(rows.map((row) => [row.sectionKey, row]));
}
