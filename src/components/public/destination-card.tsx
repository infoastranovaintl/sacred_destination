import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import type { DestinationCardData } from "@/server/repositories/content-repository";

export function DestinationCard({ destination, priority = false }: { destination: DestinationCardData; priority?: boolean }) {
  return (
    <article className="group flex flex-col">
      <Link
        href={`/destinations/${destination.slug}`}
        className="relative block aspect-[4/3] overflow-hidden rounded-card bg-surface-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <AppImage
          src={destination.coverUrl}
          alt={destination.coverAlt}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
        <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
          {destination.categories.slice(0, 2).map((category) => (
            <Badge key={category} variant="onImage">
              {category}
            </Badge>
          ))}
        </div>
      </Link>
      <div className="flex flex-1 flex-col px-1 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
              <MapPin className="size-3.5" aria-hidden="true" />
              {destination.region ? `${destination.region}, ${destination.country}` : destination.country}
            </p>
            <h3 className="mt-1.5 text-xl font-semibold tracking-tight text-foreground">
              <Link href={`/destinations/${destination.slug}`} className="outline-none hover:text-primary focus-visible:text-primary">
                {destination.name}
              </Link>
            </h3>
          </div>
          <span className="mt-4 inline-flex size-8 shrink-0 items-center justify-center rounded-pill border border-border text-foreground-muted transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground-muted">{destination.shortDescription}</p>
        <Link
          href={`/destinations/${destination.slug}`}
          className="mt-3 inline-flex w-fit items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Discover destination
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
