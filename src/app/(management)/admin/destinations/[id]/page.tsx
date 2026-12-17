import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, type SearchParamsRecord } from "@/components/admin/ui";
import { DestinationForm } from "@/components/admin/destination-form";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getAdminDestination, listMediaOptions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function EditDestinationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.DESTINATIONS_MANAGE, `/admin/destinations/${id}`);
  const sp = await searchParams;
  const [destination, mediaOptions] = await Promise.all([getAdminDestination(id), listMediaOptions()]);
  if (!destination) notFound();

  return (
    <div>
      <Link href="/admin/destinations" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All destinations
      </Link>
      <div className="mt-5">
        <PageHeader eyebrow="Edit destination" title={destination.dest.name} description={`Last updated ${new Date(destination.dest.updatedAt).toUTCString()}. Changes to published destinations appear on the website immediately.`} />
      </div>
      <Flash searchParams={sp} />
      <DestinationForm
        destination={{
          id: destination.dest.id,
          name: destination.dest.name,
          slug: destination.dest.slug,
          country: destination.dest.country,
          region: destination.dest.region,
          shortDescription: destination.dest.shortDescription,
          fullDescription: destination.dest.fullDescription,
          bestTimeToVisit: destination.dest.bestTimeToVisit,
          travelInfo: destination.dest.travelInfo,
          popularActivities: destination.dest.popularActivities ?? [],
          coverMediaId: destination.dest.coverMediaId,
          featured: destination.dest.featured,
          status: destination.dest.status,
          seoTitle: destination.dest.seoTitle,
          seoDescription: destination.dest.seoDescription,
          sortOrder: destination.dest.sortOrder,
          categories: destination.categories,
          galleryMediaIds: destination.gallery.map((row) => row.gallery.mediaId),
        }}
        mediaOptions={mediaOptions}
      />
    </div>
  );
}
