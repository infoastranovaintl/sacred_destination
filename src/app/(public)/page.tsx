import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays } from "lucide-react";
import { getDb } from "@/db";
import { media } from "@/db/schema";
import { ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AppImage } from "@/components/ui/app-image";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/public/section-header";
import { TripPlanner } from "@/components/public/trip-planner";
import { RatingStars } from "@/components/public/rating-stars";
import { CarouselRow } from "@/components/ui/carousel-cards";
import PolaroidLineCarousel from "@/components/ui/polaroid-line-carousel";
import { getSiteSettings, getHomepageSections } from "@/server/services/settings-service";
import { Reveal, RevealItem, RevealStagger } from "@/components/ui/reveal";
import {
  getFeaturedDestinations,
  getPublishedBlogPosts,
  getPublishedDestinationsForSelect,
  getPublishedTestimonials,
  searchPublishedPackages,
} from "@/server/repositories/content-repository";
import { formatDate } from "@/lib/utils";
import { TRAVEL_CATEGORIES } from "@/lib/constants";
import { JsonLd } from "@/lib/seo";
import type { StoryFeature, TrustIndicator } from "@/types/domain";

export const dynamic = "force-dynamic";

const TRUST_FALLBACK: TrustIndicator[] = [
  { number: "01", title: "Trusted experience", description: "Twelve years of planning small, thoughtful journeys with local teams we know by name." },
  { number: "02", title: "Best trip guidance", description: "Honest advice on pace, season and budget before you commit." },
  { number: "03", title: "Customer satisfaction", description: "Most of our travellers come back, or send the people they love." },
  { number: "04", title: "Local expertise", description: "Guides and hosts who live where you travel and know its quiet hours." },
];

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[] }>;
}) {
  const sp = await searchParams;
  const requestedCategory = typeof sp.category === "string" ? sp.category : undefined;
  const activeCategory = TRAVEL_CATEGORIES.find((category) => category === requestedCategory);

  const db = await getDb();
  const [sections, settings, featuredDestinations, packagesResult, testimonials, postsResult, plannerDestinations, mediaRows] =
    await Promise.all([
      getHomepageSections(),
      getSiteSettings(),
      getFeaturedDestinations(6),
      searchPublishedPackages({ category: activeCategory, page: 1, perPage: 6 }),
      getPublishedTestimonials(4),
      getPublishedBlogPosts({ limit: 3 }),
      getPublishedDestinationsForSelect(),
      db.select({ id: media.id, url: media.url, alt: media.altText }).from(media),
    ]);

  const mediaById = new Map(mediaRows.map((row) => [row.id, row]));
  const mediaFor = (id: string | null | undefined, fallbackUrl: string, fallbackAlt: string) => {
    const item = id ? mediaById.get(id) : undefined;
    return item ? { url: item.url, alt: item.alt || fallbackAlt } : { url: fallbackUrl, alt: fallbackAlt };
  };

  const heroSection = sections.hero;
  const heroContent = (heroSection?.content ?? {}) as {
    secondaryCtaLabel?: string;
    secondaryCtaUrl?: string;
    plannerTitle?: string;
    plannerHint?: string;
  };
  const heroImage = {
    url: "/images/hero-sacred.jpg",
    alt: "A golden sun rising behind snow-capped mountains above a calm lake with prayer flags",
  };
  const hero = {
    eyebrow: heroSection?.eyebrow ?? "Travel, considered.",
    title: heroSection?.title ?? "Your Next Journey Begins Here",
    subtitle: heroSection?.subtitle ?? "Thoughtful journeys to the places that stay with you — from Himalayan trails to quiet island mornings.",
    ctaLabel: heroSection?.ctaLabel ?? "Plan your trip",
    ctaUrl: heroSection?.ctaUrl ?? "/plan",
    secondaryCtaLabel: heroContent.secondaryCtaLabel ?? "Explore destinations",
    secondaryCtaUrl: heroContent.secondaryCtaUrl ?? "/destinations",
    plannerTitle: heroContent.plannerTitle ?? "Find your next journey",
    plannerHint: heroContent.plannerHint ?? "Search real destinations and travel dates",
  };

  const storySection = sections.story;
  const storyContent = (storySection?.content ?? {}) as {
    features?: StoryFeature[];
    stat?: { value?: string; label?: string };
    secondaryMediaId?: string;
  };
  const storyImage = mediaFor(storySection?.mediaId, "/images/seed/story-1.jpg", "A traveller walking through an old town lane");
  const storySecondary = mediaFor(storyContent.secondaryMediaId, "/images/seed/story-2.jpg", "An open road through red desert mountains");
  const storyParagraphs = (
    storySection?.body ??
    "We are a small team of travel planners, mountain guides and hosts who live across the places we recommend.\n\nWe keep groups small, work directly with local families and stay reachable from the first conversation to the flight home."
  )
    .split(/\n{2,}/)
    .filter(Boolean);
  const _storyFeatures: StoryFeature[] =
    storyContent.features?.length
      ? storyContent.features
      : [
          { title: "Local first", description: "We work with guides, hosts and family-run stays who call these places home." },
          { title: "Small by design", description: "Fewer travellers, more attention, and space for the unexpected." },
        ];
  const _storyStat = storyContent.stat ?? { value: "12+", label: "Years planning meaningful journeys" };

  const trustSection = sections.trust;
  const trustContent = (trustSection?.content ?? {}) as { indicators?: TrustIndicator[] };
  const trustIndicators = trustContent.indicators?.length ? trustContent.indicators : TRUST_FALLBACK;

  const ctaSection = sections.next_trip_cta;
  const ctaImage = mediaFor(ctaSection?.mediaId, "/images/seed/cta.jpg", "A mountain ridge with ancient stone ruins");

  const destinationsHeading = sections.featured_destinations;
  const packagesHeading = sections.featured_packages;
  const testimonialsHeading = sections.testimonials;
  const blogHeading = sections.blog;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "TravelAgency",
    name: settings.brandName,
    description: settings.tagline,
    email: settings.contactEmail,
    telephone: settings.contactPhone,
    address: { "@type": "PostalAddress", streetAddress: settings.contactAddress, addressCountry: "NP" },
    url: "/",
  };

  return (
    <>
      <JsonLd data={jsonLd} />

      {/* 1. Hero */}
      <section id="home-hero" className="relative -mt-20">
        <div className="relative isolate flex min-h-[110svh] flex-col overflow-hidden bg-surface-inverse">
          <AppImage
            src={heroImage.url}
            alt={heroImage.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-scrim" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 h-[5%] bg-gradient-to-t from-background to-transparent" aria-hidden="true" />
          <div className="page-shell relative z-10 flex w-full flex-1 flex-col pb-5 pt-24 sm:pb-8 sm:pt-28 lg:pb-10">
            <Reveal className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
              <div className="max-w-3xl text-left">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-on-image-muted">
                  Sacred Destination
                </p>
                <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.04] tracking-tight text-on-image sm:text-5xl lg:text-6xl xl:text-7xl">
                  {hero.title}
                </h1>
                <p className="mt-5 max-w-2xl text-pretty text-sm leading-relaxed text-on-image-muted sm:text-lg">
                  {hero.subtitle}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3 lg:justify-end lg:pb-1">
                <ButtonLink href={hero.ctaUrl} size="lg">
                  {hero.ctaLabel}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink
                  href={hero.secondaryCtaUrl}
                  variant="outline"
                  size="lg"
                  className="border-on-image/30 bg-on-image/10 text-on-image backdrop-blur-sm hover:border-on-image/50 hover:bg-on-image/20"
                >
                  {hero.secondaryCtaLabel}
                </ButtonLink>
              </div>
            </Reveal>

            <Reveal delay={0.12} className="mx-auto mt-6 mb-14 w-full max-w-6xl sm:mt-8 sm:mb-20">
              <TripPlanner
                destinations={plannerDestinations}
                title={hero.plannerTitle}
                hint={hero.plannerHint}
                defaults={{ category: activeCategory }}
              />
            </Reveal>
          </div>
        </div>
      </section>

      {/* 3. Featured destinations */}
      <section id="destinations" className="flex min-h-[100svh] items-center bg-background py-16 md:py-20">
        <div className="page-shell w-full">
          {featuredDestinations.length ? (
            <Reveal>
            <CarouselRow
              title={destinationsHeading?.title ?? "Places worth the journey"}
              action={
                <ButtonLink href={destinationsHeading?.ctaUrl ?? "/destinations"} variant="outline">
                  {destinationsHeading?.ctaLabel ?? "View all destinations"}
                  <ArrowUpRight className="size-4" aria-hidden="true" />
                </ButtonLink>
              }
              items={featuredDestinations.map((destination) => ({
                id: destination.id,
                href: `/destinations/${destination.slug}`,
                title: destination.name,
                subtitle: [destination.region, destination.country].filter(Boolean).join(", "),
                imageUrl: destination.coverUrl,
                imageAlt: destination.coverAlt,
                badge: destination.categories[0] ?? undefined,
                meta: destination.shortDescription,
              }))}
            />
            </Reveal>
          ) : (
            <EmptyState
              title="Destinations are being prepared"
              description="Our team is adding new places to the collection. Tell us where you dream of going and we will plan it for you."
              action={<ButtonLink href="/contact">Talk to a travel planner</ButtonLink>}
            />
          )}
        </div>
      </section>

      {/* 4. Featured packages */}
      <section id="trips" className="bg-surface py-16 md:py-24">
        <div className="page-shell">
          <Reveal>
          <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                {packagesHeading?.title ?? "Journeys shaped around you"}
              </h2>
            </div>
            <ButtonLink href={"/destinations"} variant="outline">
              Explore destinations
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          </div>
          </Reveal>

          {packagesResult.items.length ? (
            <PolaroidLineCarousel
              height="68svh"
              cardWidth={320}
              sag={42}
              string="#8a7f72"
              background="transparent"
              fadeColor="var(--sd-color-surface)"
              ink="var(--sd-color-foreground)"
              ariaLabel="Featured journeys"
              initialIndex={3}
              loop
              slides={packagesResult.items.map((pkg) => ({
                image: pkg.coverUrl,
                title: pkg.name,
                caption: `${pkg.destination.name}, ${pkg.destination.country}`,
                alt: pkg.coverAlt,
              }))}
            />
          ) : (
            <EmptyState
              className="mt-8"
              title="No journeys match that travel style yet"
              description="Try another style, or tell us what you have in mind and we will design a custom trip."
              action={<ButtonLink href="/plan">Plan a custom trip</ButtonLink>}
            />
          )}
        </div>
      </section>

      {/* 6. Our story */}
      <section id="story" className="section-pad">
        <div className="page-shell">
          <Reveal>
          <div className="rounded-hero border border-border bg-surface p-6 shadow-card sm:p-10 lg:p-14">
            <div className="grid items-center gap-12 lg:grid-cols-[1fr_0.95fr] lg:gap-16">
              <div>
                <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  {storySection?.title ?? "We travel slowly, and we plan carefully."}
                </h2>
                <div className="mt-5 space-y-4 text-base leading-relaxed text-foreground-muted">
                  {storyParagraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
                <div className="mt-8">
                  <ButtonLink href={storySection?.ctaUrl ?? "/about"}>
                    {storySection?.ctaLabel ?? "Read our story"}
                    <ArrowUpRight className="size-4" aria-hidden="true" />
                  </ButtonLink>
                </div>
              </div>

              <div className="relative mx-auto aspect-[5/4] w-full max-w-xl">
                <div className="absolute right-0 top-0 h-[86%] w-[78%] overflow-hidden rounded-card bg-surface-muted shadow-card">
                  <AppImage src={storyImage.url} alt={storyImage.alt} fill sizes="(min-width: 1024px) 34vw, 80vw" className="object-cover" />
                </div>
                <div className="absolute bottom-0 left-0 aspect-[4/3] w-[46%] overflow-hidden rounded-card border-4 border-surface bg-surface-muted shadow-floating">
                  <AppImage src={storySecondary.url} alt={storySecondary.alt} fill sizes="(min-width: 1024px) 20vw, 45vw" className="object-cover" />
                </div>
              </div>
            </div>
          </div>
          </Reveal>
        </div>
      </section>

      {/* 6. Trust indicators */}
      <section id="trust" className="bg-background py-16 md:py-24">
        <div className="page-shell">
          <Reveal>
            <SectionHeader
              title={trustSection?.title ?? "Why travellers trust us"}
              description={trustSection?.subtitle}
              align="center"
            />
          </Reveal>
          <RevealStagger className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
            {trustIndicators.map((item, index) => (
              <RevealItem
                key={`${item.number}-${item.title}`}
                className={
                  index === 0
                    ? "lg:px-7 lg:first:pl-0"
                    : "border-t border-border pt-8 sm:border-t-0 sm:pt-0 lg:border-l lg:border-t-0 lg:px-7"
                }
              >
                <div className="flex items-start gap-3">
                  <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  <div>
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground-muted">{item.description}</p>
                  </div>
                </div>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>
      </section>

      {/* 7. Traveller stories */}
      <section id="stories" className="bg-surface py-16 md:py-24">
        <div className="page-shell">
          <Reveal>
          <SectionHeader
            title={testimonialsHeading?.title ?? "Traveller stories"}
            description={testimonialsHeading?.subtitle}
          />
          </Reveal>
          {testimonials.length ? (
            <RevealStagger className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              {testimonials.map((testimonial) => (
                <RevealItem key={testimonial.id}>
                <figure className="flex h-full flex-col rounded-card border border-border bg-background p-6">
                  <RatingStars rating={testimonial.rating} />
                  <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-foreground">
                    “{testimonial.quote}”
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                    {testimonial.imageUrl ? (
                      <span className="relative size-11 shrink-0 overflow-hidden rounded-pill bg-surface-muted">
                        <AppImage src={testimonial.imageUrl} alt={testimonial.customerName} fill sizes="44px" className="object-cover" />
                      </span>
                    ) : (
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-sm font-semibold text-primary">
                        {testimonial.customerName.slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">{testimonial.customerName}</p>
                      <p className="truncate text-xs text-foreground-muted">
                        {testimonial.destinationLabel ?? testimonial.location ?? "Sacred Destination traveller"}
                      </p>
                    </div>
                  </figcaption>
                </figure>
                </RevealItem>
              ))}
            </RevealStagger>
          ) : (
            <EmptyState
              className="mt-10"
              title="Traveller stories are on their way"
              description="Approved reviews from our travellers will appear here after their journeys."
            />
          )}
        </div>
      </section>

      {/* 8. Next trip CTA */}
      <section className="section-pad">
        <div className="page-shell">
          <Reveal>
          <div className="relative isolate flex min-h-[420px] items-center justify-center overflow-hidden rounded-hero bg-surface-inverse sm:min-h-[460px]">
            <AppImage src={ctaImage.url} alt={ctaImage.alt} fill sizes="(min-width: 1280px) 1200px, 100vw" className="object-cover" />
            <div className="absolute inset-0 bg-scrim-strong" aria-hidden="true" />
            <div className="relative z-10 mx-auto max-w-3xl px-6 py-16 text-center sm:px-8">
              <h2 className="text-balance text-3xl font-bold tracking-tight text-on-image sm:text-4xl lg:text-5xl">
                {ctaSection?.title ?? "Plan Your Next Trip With Confidence And Ease"}
              </h2>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-on-image-muted">
                {ctaSection?.subtitle}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <ButtonLink href={ctaSection?.ctaUrl ?? "/plan"} size="lg">
                  {ctaSection?.ctaLabel ?? "Start planning"}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink
                  href="/contact"
                  variant="outline"
                  size="lg"
                  className="border-on-image/30 bg-on-image/10 text-on-image backdrop-blur-sm hover:border-on-image/50 hover:bg-on-image/20"
                >
                  Ask a question
                </ButtonLink>
              </div>
            </div>
          </div>
          </Reveal>
        </div>
      </section>

      {/* 9. Blog / travel stories */}
      <section id="journal" className="pb-20 md:pb-28">
        <div className="page-shell">
          <Reveal>
          <SectionHeader
            title={blogHeading?.title ?? "Notes from the road"}
            description={blogHeading?.subtitle}
            action={
              <ButtonLink href={blogHeading?.ctaUrl ?? "/blog"} variant="outline">
                {blogHeading?.ctaLabel ?? "Read all stories"}
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </ButtonLink>
            }
          />
          </Reveal>
          {postsResult.items.length ? (
            <RevealStagger className="mt-10 grid gap-8 md:grid-cols-3">
              {postsResult.items.map((post) => (
                <RevealItem key={post.id}>
                <article className="group flex flex-col">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="relative block aspect-[16/10] overflow-hidden rounded-card bg-surface-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <AppImage
                      src={post.coverUrl}
                      alt={post.coverAlt}
                      fill
                      sizes="(min-width: 768px) 32vw, 92vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    {post.category ? (
                      <span className="absolute left-4 top-4">
                        <Badge variant="onImage">{post.category.name}</Badge>
                      </span>
                    ) : null}
                  </Link>
                  <div className="flex flex-1 flex-col px-1 pt-4">
                    <p className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      <time dateTime={post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined}>
                        {formatDate(post.publishedAt)}
                      </time>
                      <span aria-hidden="true">·</span>
                      {post.authorName ?? "Sacred Destination"}
                    </p>
                    <h3 className="mt-2 text-xl font-semibold leading-snug tracking-tight text-foreground">
                      <Link href={`/blog/${post.slug}`} className="outline-none hover:text-primary focus-visible:text-primary">
                        {post.title}
                      </Link>
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground-muted">{post.excerpt}</p>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Read article
                      <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
                </RevealItem>
              ))}
            </RevealStagger>
          ) : (
            <EmptyState
              className="mt-10"
              title="The first journal entries are being written"
              description="Practical guides and field notes from our team will appear here soon."
            />
          )}
        </div>
      </section>
    </>
  );
}
