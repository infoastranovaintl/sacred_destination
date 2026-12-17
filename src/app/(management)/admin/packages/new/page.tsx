import { PackageForm } from "@/components/admin/package-form";
import { PageHeader } from "@/components/customer/page-header";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listAllDestinationOptions, listMediaOptions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function NewPackagePage() {
  await requirePermission(PERMISSIONS.PACKAGES_MANAGE, "/admin/packages/new");
  const [destinations, mediaOptions] = await Promise.all([listAllDestinationOptions(), listMediaOptions()]);
  return (
    <div>
      <PageHeader eyebrow="Packages" title="New package" description="Create a travel package." />
      <PackageForm destinations={destinations} mediaOptions={mediaOptions} />
    </div>
  );
}
