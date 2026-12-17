import { notFound } from "next/navigation";
import { PackageForm } from "@/components/admin/package-form";
import { PageHeader } from "@/components/customer/page-header";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getAdminPackage, listAllDestinationOptions, listMediaOptions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function EditPackagePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission(PERMISSIONS.PACKAGES_MANAGE, "/admin/packages");
  const { id } = await params;
  const [data, destinations, mediaOptions] = await Promise.all([getAdminPackage(id), listAllDestinationOptions(), listMediaOptions()]);
  if (!data) notFound();
  return (
    <div>
      <PageHeader eyebrow="Packages" title="Edit package" description={data.pkg.name} />
      <PackageForm
        pkg={data.pkg}
        destinations={destinations}
        mediaOptions={mediaOptions}
        gallery={data.gallery.map((g) => ({ mediaId: g.image.mediaId }))}
        options={data.options.map((o) => ({ id: o.id, name: o.name, price: o.price, currency: o.currency, category: o.category, description: o.description }))}
        departures={data.departures.map((d) => ({ id: d.id, departureDate: d.departureDate, returnDate: d.returnDate, price: "0", currency: "USD", seatsTotal: d.capacity, seatsAvailable: d.capacity, status: d.status }))}
        pricing={data.pricing.map((p) => ({ currency: p.currency, price: p.pricePerPerson, childPrice: p.childPricePerPerson, infantPrice: p.infantPricePerPerson }))}
        itinerary={data.itinerary}
        inclusions={data.inclusions.map((i) => ({ label: i.text }))}
        exclusions={data.exclusions.map((i) => ({ label: i.text }))}
        categories={data.categories}
      />
    </div>
  );
}
