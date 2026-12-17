import { buildMetadata } from "@/lib/seo";
import { searchPublishedDestinations } from "@/server/repositories/content-repository";
import { ExploreGallery } from "@/components/public/explore-gallery";
import { Reveal } from "@/components/ui/reveal";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Explore",
  description:
    "Browse curated destinations by interest — from Himalayan trails and Japanese gardens to Mediterranean coastlines — and find your next journey.",
  path: "/explore",
});

export default async function ExplorePage() {
  const result = await searchPublishedDestinations({ page: 1, perPage: 60 });

  const destinations = result.items.map((destination) => ({
    id: destination.id,
    name: destination.name,
    slug: destination.slug,
    country: destination.country,
    region: destination.region,
    shortDescription: destination.shortDescription,
    coverUrl: destination.coverUrl,
    coverAlt: destination.coverAlt,
    categories: destination.categories,
    packageCount: destination.packageCount,
    featured: destination.featured,
  }));

  return (
    <section className="bg-background">
      <div className="page-shell pb-16 pt-10 md:pb-24 md:pt-14">
        <Reveal>
          <div className="max-w-3xl">
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Explore the world
            </h1>
          </div>
        </Reveal>

        <div className="mt-8 md:mt-10">
          <ExploreGallery destinations={destinations} />
        </div>
      </div>
    </section>
  );
}
