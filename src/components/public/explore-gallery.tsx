"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Compass, MapPin } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/utils";

export type ExploreDestination = {
  id: string;
  name: string;
  slug: string;
  country: string;
  region: string | null;
  shortDescription: string;
  coverUrl: string;
  coverAlt: string;
  categories: string[];
  packageCount: number;
  featured: boolean;
};

const ASPECTS = [
  "aspect-[3/4]",
  "aspect-[4/5]",
  "aspect-[1/1]",
  "aspect-[4/5]",
  "aspect-[3/5]",
  "aspect-[5/4]",
  "aspect-[4/5]",
  "aspect-[2/3]",
] as const;

function stableHash(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  return hash;
}

export function ExploreGallery({ destinations }: { destinations: ExploreDestination[] }) {
  const reduce = useReducedMotion();

  if (!destinations.length) {
    return (
      <div className="rounded-panel border border-dashed border-border bg-surface-muted px-6 py-16 text-center">
        <Compass className="mx-auto size-8 text-foreground-subtle" aria-hidden="true" />
        <h2 className="mt-4 text-xl font-semibold text-foreground">Destinations are being curated</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-foreground-muted">
          New places are being added. Tell us where you dream of going and we will shape a journey around it.
        </p>
      </div>
    );
  }

  return (
    <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
      {destinations.map((destination, index) => {
        const aspect = ASPECTS[stableHash(destination.id) % ASPECTS.length];
        const location = [destination.region, destination.country].filter(Boolean).join(", ");
        return (
          <motion.article
            key={destination.id}
            initial={reduce ? false : { opacity: 0, y: 26, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, margin: "-8% 0px -6% 0px" }}
            transition={{
              duration: 0.6,
              delay: Math.min(index * 0.04, 0.32),
              ease: [0.22, 1, 0.36, 1],
              scale: { type: "spring", stiffness: 170, damping: 22 },
            }}
            className="mb-4 break-inside-avoid"
          >
            <Link
              href={`/destinations/${destination.slug}`}
              className="group relative block overflow-hidden rounded-[1.25rem] bg-surface-muted shadow-card outline-none transition-transform duration-300 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <div className={cn("relative w-full overflow-hidden", aspect)}>
                <AppImage
                  src={destination.coverUrl}
                  alt={destination.coverAlt}
                  fill
                  sizes="(min-width: 1280px) 24vw, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 96vw"
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.045]"
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-black/72 via-black/10 to-transparent opacity-55 transition-opacity duration-300 group-hover:opacity-90"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                  <div className="translate-y-3 transition-transform duration-300 group-hover:translate-y-0">
                    <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-white/80">
                      <MapPin className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{location}</span>
                    </p>
                    <h3 className="mt-1.5 text-xl font-semibold leading-tight tracking-tight text-white sm:text-2xl">
                      {destination.name}
                    </h3>
                    <div className="grid grid-rows-[0fr] opacity-0 transition-all duration-300 group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-visible:grid-rows-[1fr] group-focus-visible:opacity-100">
                      <div className="overflow-hidden">
                        <p className="mt-3 max-w-[28ch] text-sm leading-relaxed text-white/85">
                          {destination.shortDescription}
                        </p>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                          Explore
                          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Link>
          </motion.article>
        );
      })}
    </div>
  );
}
