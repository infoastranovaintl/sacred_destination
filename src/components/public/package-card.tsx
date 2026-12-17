import Link from "next/link";
import { ArrowUpRight, Clock3, MapPin } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { RatingStars } from "./rating-stars";
import { formatMoney } from "@/lib/currency";
import type { PackageCardData } from "@/server/repositories/content-repository";

export function PackageCard({ pkg, priority = false }: { pkg: PackageCardData; priority?: boolean }) {
  const href = `/plan?package=${pkg.id}`;
  return (
    <article className="group flex h-full flex-col rounded-card border border-border bg-surface p-3 shadow-card transition-transform duration-300 hover:-translate-y-1">
      <Link
        href={href}
        className="relative block aspect-[4/3] overflow-hidden rounded-[1.1rem] bg-surface-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <AppImage
          src={pkg.coverUrl}
          alt={pkg.coverAlt}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {pkg.categories.slice(0, 2).map((category) => (
            <Badge key={category} variant="onImage">
              {category}
            </Badge>
          ))}
        </div>
        <div className="absolute bottom-3 right-3">
          <Badge variant="onImage">
            {pkg.rating ? (
              <>
                <span className="text-warning">★</span>
                {pkg.rating.average.toFixed(1)} ({pkg.rating.count})
              </>
            ) : (
              "New journey"
            )}
          </Badge>
        </div>
      </Link>

      <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
        <div className="flex items-start justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
            <MapPin className="size-3.5" aria-hidden="true" />
            {pkg.destination.name}, {pkg.destination.country}
          </p>
          {pkg.rating ? <RatingStars rating={pkg.rating.average} className="hidden sm:inline-flex" /> : null}
        </div>
        <h3 className="mt-2 text-lg font-semibold tracking-tight text-foreground">
          <Link href={href} className="outline-none hover:text-primary focus-visible:text-primary">
            {pkg.name}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-foreground-muted">{pkg.shortDescription}</p>
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
          <Clock3 className="size-3.5" aria-hidden="true" />
          {pkg.durationDays} Days {pkg.durationNights} Nights
        </p>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
          <div>
            {pkg.price ? (
              <>
                <p className="text-lg font-bold leading-none tracking-tight text-foreground">
                  {formatMoney(pkg.price.amount, pkg.price.currency)}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">per person{pkg.price.converted ? " · converted estimate" : ""}</p>
              </>
            ) : (
              <p className="text-sm font-semibold text-foreground">Price on request</p>
            )}
          </div>
          <Link
            href={href}
            className="inline-flex items-center gap-1.5 rounded-pill bg-surface-muted px-3.5 py-2 text-xs font-semibold text-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
          >
            Plan this trip
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
