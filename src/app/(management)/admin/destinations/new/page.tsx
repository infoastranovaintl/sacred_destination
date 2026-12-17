import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, type SearchParamsRecord } from "@/components/admin/ui";
import { DestinationForm } from "@/components/admin/destination-form";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listMediaOptions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function NewDestinationPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.DESTINATIONS_MANAGE, "/admin/destinations/new");
  const sp = await searchParams;
  const mediaOptions = await listMediaOptions();
  return (
    <div>
      <Link href="/admin/destinations" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All destinations
      </Link>
      <div className="mt-5">
        <PageHeader eyebrow="New destination" title="Add a destination" description="Start with a draft, add its cover image and travel styles, then publish when it is ready." />
      </div>
      <Flash searchParams={sp} />
      <DestinationForm destination={null} mediaOptions={mediaOptions} />
    </div>
  );
}
