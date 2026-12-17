import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { destinations } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth/session";
import { getSiteSettings } from "@/server/services/settings-service";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [user, settings, db] = await Promise.all([getCurrentUser(), getSiteSettings(), getDb()]);
  const footerDestinations = await db
    .select({ name: destinations.name, slug: destinations.slug, country: destinations.country })
    .from(destinations)
    .where(eq(destinations.status, "published"))
    .orderBy(asc(destinations.sortOrder))
    .limit(6);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader
        user={user ? { fullName: user.fullName, primaryRole: user.primaryRole, roles: user.roles } : null}
      />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter settings={settings} destinations={footerDestinations} />
    </div>
  );
}
