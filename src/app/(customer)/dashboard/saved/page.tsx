import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { DestinationCard } from "@/components/public/destination-card";
import { PackageCard } from "@/components/public/package-card";
import { RemoveSavedButton } from "@/components/customer/remove-saved-button";
import { requireUser } from "@/lib/auth/session";
import { searchPublishedDestinations, searchPublishedPackages } from "@/server/repositories/content-repository";
import { getCustomerSavedIds } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = await requireUser("/dashboard/saved");
  const [savedIds, destinationResult, packageResult] = await Promise.all([
    getCustomerSavedIds(user.id),
    searchPublishedDestinations({ page: 1, perPage: 24 }),
    searchPublishedPackages({ page: 1, perPage: 24 }),
  ]);
  const destinations = destinationResult.items.filter((item) => savedIds.destinationIds.has(item.id));
  const packages = packageResult.items.filter((item) => savedIds.packageIds.has(item.id));

  return (
    <div>
      <PageHeader
        eyebrow="Saved"
        title="Places and journeys to come back to"
        description="Everything you have saved for later. Remove anything when you have decided, or open it to start planning."
        actions={<ButtonLink href="/destinations" variant="outline">Explore destinations</ButtonLink>}
      />

      {destinations.length === 0 && packages.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          description="Tap “Save for later” on any destination or travel package and it will wait for you here."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <ButtonLink href="/destinations">Browse destinations</ButtonLink>
              <ButtonLink href="/plan" variant="outline">Plan a trip</ButtonLink>
            </div>
          }
        />
      ) : (
        <div className="space-y-12">
          {destinations.length ? (
            <section aria-labelledby="saved-destinations">
              <h2 id="saved-destinations" className="text-xl font-semibold tracking-tight text-foreground">Saved destinations <span className="text-base font-normal text-foreground-muted">({destinations.length})</span></h2>
              <div className="mt-5 grid gap-x-6 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
                {destinations.map((destination) => (
                  <div key={destination.id} className="flex flex-col">
                    <DestinationCard destination={destination} />
                    <div className="mt-2 px-1"><RemoveSavedButton itemType="destination" itemId={destination.id} /></div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {packages.length ? (
            <section aria-labelledby="saved-packages">
              <h2 id="saved-packages" className="text-xl font-semibold tracking-tight text-foreground">Saved journeys <span className="text-base font-normal text-foreground-muted">({packages.length})</span></h2>
              <div className="mt-5 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {packages.map((pkg) => (
                  <div key={pkg.id} className="flex flex-col">
                    <PackageCard pkg={pkg} />
                    <div className="mt-2 px-2"><RemoveSavedButton itemType="package" itemId={pkg.id} /></div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {destinations.length === 0 ? (
            <p className="rounded-card border border-dashed border-border-strong px-5 py-4 text-sm text-foreground-muted">
              You have no saved destinations yet. <ButtonLink href="/destinations" variant="ghost" size="sm" className="h-auto px-1.5 py-0">Browse destinations</ButtonLink>
            </p>
          ) : null}
          {packages.length === 0 ? (
            <p className="rounded-card border border-dashed border-border-strong px-5 py-4 text-sm text-foreground-muted">
              You have no saved journeys yet. <ButtonLink href="/destinations" variant="ghost" size="sm" className="h-auto px-1.5 py-0">Browse destinations</ButtonLink>
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
