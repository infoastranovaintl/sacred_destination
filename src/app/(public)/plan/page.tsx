import { TripPlannerWizard } from "@/components/booking/trip-planner-wizard";
import { getCurrentUser } from "@/lib/auth/session";
import { buildMetadata } from "@/lib/seo";
import { getPlannerData } from "@/server/repositories/content-repository";
import { getCurrencySettings } from "@/server/services/settings-service";
import { Reveal } from "@/components/ui/reveal";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Plan your trip",
  description:
    "Configure your Sacred Destination journey online, see a transparent estimate in USD or NPR, and submit a booking request for review by our travel team.",
  path: "/plan",
});

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function PlanPage({
  searchParams,
}: {
  searchParams: Promise<{ package?: string | string[]; destination?: string | string[]; date?: string | string[] }>;
}) {
  const sp = await searchParams;
  const [data, settings, user] = await Promise.all([getPlannerData(), getCurrencySettings(), getCurrentUser()]);
  const requestedPackage = first(sp.package);
  const requestedDestination = first(sp.destination);
  const requestedDate = first(sp.date);
  const packageId = data.packages.find((pkg) => pkg.id === requestedPackage || pkg.slug === requestedPackage)?.id;
  const destinationId = data.destinations.find((dest) => dest.id === requestedDestination || dest.slug === requestedDestination)?.id;

  const prefill = user
    ? {
        leadName: user.fullName ?? "",
        leadEmail: user.email,
        leadPhone: user.phone ?? "",
        country: user.country ?? "Nepal",
      }
    : undefined;

  return (
    <div className="page-shell py-10 md:py-14">

      <TripPlannerWizard
        data={data}
        settings={settings}
        isAuthenticated={Boolean(user)}
        prefill={prefill}
        defaults={{
          packageId,
          destinationId,
          departureDate: requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : undefined,
        }}
      />
    </div>
  );
}
