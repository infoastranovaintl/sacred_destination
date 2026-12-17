import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { blogPosts, destinations, packages, pages } from "@/db/schema";
import { getAppUrl } from "@/config/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getAppUrl();
  const db = await getDb();
  const [destinationRows, packageRows, postRows, pageRows] = await Promise.all([
    db.select({ slug: destinations.slug, updatedAt: destinations.updatedAt }).from(destinations).where(eq(destinations.status, "published")),
    db.select({ slug: packages.slug, updatedAt: packages.updatedAt }).from(packages).where(eq(packages.status, "published")),
    db.select({ slug: blogPosts.slug, updatedAt: blogPosts.updatedAt }).from(blogPosts).where(eq(blogPosts.status, "published")),
    db.select({ slug: pages.slug, updatedAt: pages.updatedAt }).from(pages).where(eq(pages.status, "published")),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/destinations`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/packages`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/plan`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/contact`, changeFrequency: "monthly", priority: 0.5 },
  ];

  return [
    ...staticRoutes,
    ...destinationRows.map((row) => ({ url: `${base}/destinations/${row.slug}`, lastModified: row.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...packageRows.map((row) => ({ url: `${base}/plan?package=${row.slug}`, lastModified: row.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...postRows.map((row) => ({ url: `${base}/blog/${row.slug}`, lastModified: row.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...pageRows.map((row) => ({ url: `${base}/legal/${row.slug}`, lastModified: row.updatedAt, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
