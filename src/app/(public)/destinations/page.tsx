import { Search, SlidersHorizontal } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { DestinationCard } from "@/components/public/destination-card";
import { TRAVEL_CATEGORIES } from "@/lib/constants";
import { buildMetadata } from "@/lib/seo";
import { getDestinationFilterOptions, searchPublishedDestinations } from "@/server/repositories/content-repository";
import { Reveal, RevealItem, RevealStagger } from "@/components/ui/reveal";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Destinations",
  description: "Explore Sacred Destination places across the Himalayas, Asia, Europe and beyond — with local guides, thoughtful stays and small groups.",
  path: "/destinations",
});

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function DestinationsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; country?: string | string[]; category?: string | string[]; page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const q = first(sp.q)?.trim().slice(0, 80) || undefined;
  const country = first(sp.country) || undefined;
  const category = TRAVEL_CATEGORIES.find((c) => c === first(sp.category));
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);

  const [result, filterOptions] = await Promise.all([
    searchPublishedDestinations({ q, country, category, page, perPage: 9 }),
    getDestinationFilterOptions(),
  ]);
  const hasFilters = Boolean(q || country || category);
  const queryParams = { q, country, category };

  return (
    <>
      <section className="bg-background">
        <div className="page-shell pb-20 pt-12 md:pb-28 md:pt-16">
          <Reveal>
            <div className="max-w-3xl">
              <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
                Places that stay with you
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-foreground-muted sm:text-lg">
                From high mountain trails to slow island mornings, explore the places our guides call home.
              </p>
            </div>
          </Reveal>

          <div className="sticky top-20 z-30 mt-10 bg-background/95 py-3 backdrop-blur-sm">
            <Reveal delay={0.06}>
            <form action="/destinations" method="get" className="rounded-card border border-border bg-surface p-4 sm:p-5">
              <div className="grid gap-4 md:grid-cols-[1.6fr_1fr_1fr_auto] md:items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="dest-search" className="flex items-center gap-1.5 text-xs text-foreground-muted">
                    <Search className="size-3.5" aria-hidden="true" /> Search destinations
                  </Label>
                  <Input id="dest-search" name="q" defaultValue={q ?? ""} placeholder="Country, region or place" className="h-12 bg-background" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dest-country" className="flex items-center gap-1.5 text-xs text-foreground-muted">
                    <SlidersHorizontal className="size-3.5" aria-hidden="true" /> Country
                  </Label>
                  <SelectField
                    id="dest-country"
                    name="country"
                    defaultValue={country ?? ""}
                    ariaLabel="Country"
                    placeholder="All countries"
                    placement="bottom"
                    buttonClassName="h-12 bg-transparent"
                    options={[{ value: "", label: "All countries" }, ...filterOptions.countries.map((item) => ({ value: item, label: item }))]}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="dest-category" className="text-xs text-foreground-muted">Travel style</Label>
                  <SelectField
                    id="dest-category"
                    name="category"
                    defaultValue={category ?? ""}
                    ariaLabel="Travel style"
                    placeholder="All styles"
                    placement="bottom"
                    buttonClassName="h-12 bg-transparent"
                    options={[{ value: "", label: "All styles" }, ...TRAVEL_CATEGORIES.map((item) => ({ value: item, label: item }))]}
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" size="lg" className="h-12 flex-1 md:flex-none">
                    <Search className="size-4" aria-hidden="true" /> Search
                  </Button>
                  {hasFilters ? (
                    <ButtonLink href="/destinations" variant="outline" size="lg" className="h-12">Clear</ButtonLink>
                  ) : null}
                </div>
              </div>
            </form>
            </Reveal>
          </div>

          {hasFilters ? (
            <div className="mt-6 flex flex-wrap gap-2 text-xs text-foreground-muted">
              {q ? <span className="rounded-pill bg-surface-muted px-3 py-1">Search: {q}</span> : null}
              {country ? <span className="rounded-pill bg-surface-muted px-3 py-1">{country}</span> : null}
              {category ? <span className="rounded-pill bg-surface-muted px-3 py-1">{category}</span> : null}
            </div>
          ) : null}

        {result.items.length ? (
          <RevealStagger className="mt-8 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((destination, index) => (
              <RevealItem key={destination.id}>
                <DestinationCard destination={destination} priority={index < 3} />
              </RevealItem>
            ))}
          </RevealStagger>
        ) : (
          <EmptyState
            className="mt-8"
            title="No destinations match those filters"
            description="Try a different country or travel style, or tell us where you would like to go and we will plan it with you."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <ButtonLink href="/destinations" variant="outline">Clear filters</ButtonLink>
                <ButtonLink href="/plan">Plan a custom trip</ButtonLink>
              </div>
            }
          />
        )}

        <Pagination currentPage={result.page} totalPages={result.totalPages} basePath="/destinations" searchParams={queryParams} className="mt-14" />
        </div>
      </section>
    </>
  );
}
