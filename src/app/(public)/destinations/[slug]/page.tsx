import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ArrowRight, CalendarDays, Compass, MapPin } from "lucide-react";
import { getDb } from "@/db";
import { savedDestinations } from "@/db/schema";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SaveButton } from "@/components/public/save-button";
import { PackageCard } from "@/components/public/package-card";
import { BackLink } from "@/components/ui/back-link";
import { Reveal, RevealItem, RevealStagger } from "@/components/ui/reveal";
import { getCurrentUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/currency";
import { buildMetadata, JsonLd } from "@/lib/seo";
import { getDestinationDetailBySlug } from "@/server/repositories/content-repository";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const detail = await getDestinationDetailBySlug(slug);
  if (!detail)
    return buildMetadata({
      title: "Destination not found",
      description: "This destination is not available.",
      path: `/destinations/${slug}`,
      noIndex: true,
    });
  const { destination, coverUrl } = detail;
  return buildMetadata({
    title: destination.seoTitle || `${destination.name} travel guide`,
    description: destination.seoDescription || destination.shortDescription,
    path: `/destinations/${destination.slug}`,
    image: coverUrl,
  });
}

export default async function DestinationDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const detail = await getDestinationDetailBySlug(slug);
  if (!detail) notFound();
  const { destination, coverUrl, coverAlt, gallery, categories, packages } = detail;

  const user = await getCurrentUser();
  let initiallySaved = false;
  if (user) {
    const db = await getDb();
    const rows = await db
      .select({ userId: savedDestinations.userId })
      .from(savedDestinations)
      .where(and(eq(savedDestinations.userId, user.id), eq(savedDestinations.destinationId, destination.id)))
      .limit(1);
    initiallySaved = Boolean(rows[0]);
  }

  const paragraphs = destination.fullDescription
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);
  const activities = destination.popularActivities?.filter(Boolean) ?? [];
  const heroGallery = [
    { url: coverUrl, alt: coverAlt },
    ...gallery.map((item) => ({ url: item.media.url, alt: item.media.altText || `${destination.name} view` })),
  ].filter((item, index, list) => list.findIndex((other) => other.url === item.url) === index);
  const cheapest = packages
    .filter((pkg) => pkg.price)
    .sort((a, b) => Number(a.price!.amount) - Number(b.price!.amount))[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TouristDestination",
    name: destination.name,
    description: destination.shortDescription,
    image: coverUrl,
    touristType: categories,
    containedInPlace: { "@type": "Country", name: destination.country },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div className="bg-background">
        <div className="page-shell pt-5 sm:pt-8">
          <Reveal>
            <BackLink href="/destinations" label="All destinations" />
          </Reveal>

          <Reveal className="mt-5" delay={0.04}>
            <section className="relative isolate flex min-h-[58svh] items-end overflow-hidden rounded-[1.5rem] bg-surface-inverse sm:min-h-[68svh]">
              <AppImage
                src={coverUrl}
                alt={coverAlt}
                fill
                priority
                sizes="(min-width: 1280px) 1200px, 100vw"
                className="object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/5" aria-hidden="true" />
              <div className="relative z-10 w-full px-5 pb-7 pt-28 sm:px-8 sm:pb-10 lg:px-10">
                <div className="flex flex-wrap gap-2">
                  {categories.slice(0, 4).map((category) => (
                    <Badge key={category} variant="onImage">
                      {category}
                    </Badge>
                  ))}
                </div>
                <p className="mt-5 flex items-center gap-2 text-sm font-medium text-white/80">
                  <MapPin className="size-4" aria-hidden="true" />
                  {destination.region ? `${destination.region}, ${destination.country}` : destination.country}
                </p>
                <h1 className="mt-3 max-w-4xl text-4xl font-extrabold leading-[1.04] tracking-tight text-white sm:text-5xl lg:text-7xl">
                  {destination.name}
                </h1>
                <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/82 sm:text-lg">
                  {destination.shortDescription}
                </p>
              </div>
            </section>
          </Reveal>
        </div>

        <div className="page-shell mt-10 grid grid-cols-1 items-start gap-10 pb-16 md:mt-14 md:pb-24 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-14">
          <div className="min-w-0">
            <Reveal>
              <div className="flex flex-wrap gap-3">
                {destination.bestTimeToVisit ? (
                  <span className="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-card border border-border bg-surface px-4 py-2 text-sm text-foreground-muted sm:rounded-pill">
                    <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="text-foreground-subtle">Best time:</span>
                    <span className="min-w-0 break-words text-left font-medium text-foreground">{destination.bestTimeToVisit}</span>
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface px-4 py-2 text-sm text-foreground-muted">
                  <Compass className="size-4 text-primary" aria-hidden="true" />
                  <span className="font-medium text-foreground">{packages.length}</span>
                  {packages.length === 1 ? "journey" : "journeys"}
                </span>
              </div>
            </Reveal>

            <Reveal className="mt-10">
              <section aria-labelledby="about-destination">
                <h2 id="about-destination" className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  About {destination.name}
                </h2>
                <div className="mt-5 space-y-5 text-base leading-relaxed text-foreground-muted sm:text-[1.02rem]">
                  {paragraphs.length ? (
                    paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)
                  ) : (
                    <p>{destination.shortDescription}</p>
                  )}
                </div>
              </section>
            </Reveal>

            {destination.travelInfo ? (
              <Reveal className="mt-10">
                <section className="rounded-card border border-border bg-surface p-6 shadow-card sm:p-7" aria-label="Good to know">
                  <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Compass className="size-4 text-primary" aria-hidden="true" />
                    Good to know
                  </p>
                  <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground-muted sm:text-base">
                    {destination.travelInfo}
                  </p>
                </section>
              </Reveal>
            ) : null}

            {activities.length ? (
              <Reveal className="mt-10">
                <section aria-labelledby="popular-activities">
                  <h2 id="popular-activities" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    Popular experiences
                  </h2>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    {activities.map((activity) => (
                      <span
                        key={activity}
                        className="inline-flex items-center rounded-pill border border-border bg-surface px-4 py-2 text-sm text-foreground"
                      >
                        {activity}
                      </span>
                    ))}
                  </div>
                </section>
              </Reveal>
            ) : null}

            {heroGallery.length > 1 ? (
              <Reveal className="mt-12">
                <section aria-labelledby="destination-gallery">
                  <div className="flex items-end justify-between gap-4">
                    <h2 id="destination-gallery" className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                      Scenes from {destination.name}
                    </h2>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
                    {heroGallery.slice(1, 7).map((image, index) => (
                      <div
                        key={image.url}
                        className={`relative overflow-hidden rounded-card bg-surface-muted ${
                          index === 0 ? "col-span-2 aspect-[4/3] md:col-span-1 md:aspect-[4/5]" : "aspect-[4/5]"
                        }`}
                      >
                        <AppImage
                          src={image.url}
                          alt={image.alt}
                          fill
                          sizes="(min-width: 768px) 30vw, 48vw"
                          className="object-cover transition-transform duration-700 hover:scale-[1.03]"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              </Reveal>
            ) : null}
          </div>

          <aside className="min-w-0 lg:sticky lg:top-24">
            <Reveal delay={0.06}>
              <div className="rounded-panel border border-border bg-surface p-6 shadow-card">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground-subtle">Plan this trip</p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight text-foreground">{destination.name}</h2>
                <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
                  Choose dates, travellers and preferences for a clear estimate. No payment is taken online.
                </p>

                <dl className="mt-6 space-y-3 border-y border-border py-5 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-foreground-muted">Country</dt>
                    <dd className="text-right font-medium text-foreground">{destination.country}</dd>
                  </div>
                  {destination.region ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-foreground-muted">Region</dt>
                      <dd className="text-right font-medium text-foreground">{destination.region}</dd>
                    </div>
                  ) : null}
                  {cheapest?.price ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-foreground-muted">From</dt>
                      <dd className="text-right font-semibold text-foreground">
                        {formatMoney(cheapest.price.amount, cheapest.price.currency)}
                        <span className="block text-xs font-normal text-foreground-muted">per person</span>
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <div className="mt-6 flex flex-col gap-3">
                  <ButtonLink href={`/plan?destination=${destination.id}`} size="lg" className="w-full">
                    Plan this trip
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </ButtonLink>
                  <div className="flex items-center gap-2">
                    <SaveButton
                      itemType="destination"
                      itemId={destination.id}
                      initiallySaved={initiallySaved}
                      isAuthenticated={Boolean(user)}
                      className="flex-1"
                    />
                    <ButtonLink href="/contact" variant="ghost" className="shrink-0">
                      Ask a question
                    </ButtonLink>
                  </div>
                </div>
              </div>
            </Reveal>
          </aside>
        </div>

        <section className="border-t border-border bg-surface py-16 md:py-24">
          <div className="page-shell">
            <Reveal>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-2xl">
                  <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                    Journeys in {destination.name}
                  </h2>
                  <p className="mt-3 text-base leading-relaxed text-foreground-muted">
                    Thoughtfully paced trips with the details worth getting right.
                  </p>
                </div>
                <ButtonLink href="/plan" variant="outline" className="w-fit">
                  Plan a trip <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
              </div>
            </Reveal>

            {packages.length ? (
              <RevealStagger className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {packages.map((pkg) => (
                  <RevealItem key={pkg.id}>
                    <PackageCard pkg={pkg} />
                  </RevealItem>
                ))}
              </RevealStagger>
            ) : (
              <Reveal className="mt-10">
                <EmptyState
                  title="No published journeys here yet"
                  description={`Tell us what you would like to see and do in ${destination.name}. We will design a custom trip and quote it by hand.`}
                  action={<ButtonLink href={`/plan?destination=${destination.id}`}>Request a custom trip</ButtonLink>}
                />
              </Reveal>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
