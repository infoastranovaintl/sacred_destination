"use client";

import React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Heart, Star } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type CarouselCardItem = {
  id: string;
  href: string;
  title: string;
  subtitle?: string;
  imageUrl: string;
  imageAlt: string;
  badge?: string;
  meta?: string;
  rating?: number | null;
  reviewCount?: number;
  priceLabel?: string;
  priceSuffix?: string;
  footerNote?: string;
};

type CarouselRowProps = {
  title: string;
  description?: string | null;
  action?: React.ReactNode;
  items: CarouselCardItem[];
  className?: string;
  beforeCards?: React.ReactNode;
};

export function CarouselItemCard({ item }: { item: CarouselCardItem }) {
  return (
    <Card className="group relative flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface p-0 shadow-none transition-shadow duration-300 hover:shadow-card">
      <div className="relative aspect-[4/5] w-full overflow-hidden">
        <AppImage
          src={item.imageUrl}
          alt={item.imageAlt}
          fill
          sizes="(min-width: 1280px) 33vw, (min-width: 768px) 48vw, 84vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {item.badge ? (
          <Badge className="absolute left-3 top-3 rounded-pill bg-white/92 px-2.5 py-1 text-[11px] font-medium text-foreground shadow-sm">
            {item.badge}
          </Badge>
        ) : null}
        <span
          aria-hidden="true"
          className="absolute right-3 top-3 inline-flex size-9 items-center justify-center rounded-full bg-white/85 text-foreground-muted backdrop-blur-sm"
        >
          <Heart className="size-4" />
        </span>
      </div>

      <div className="flex flex-1 flex-col">
        <CardContent className="p-5 pb-2">
          {item.subtitle ? (
            <p className="text-xs font-medium tracking-wide text-foreground-muted">{item.subtitle}</p>
          ) : null}
          <h3 className="mt-1 line-clamp-2 text-lg font-semibold leading-snug tracking-tight text-foreground">
            {item.title}
          </h3>
          {item.meta ? <p className="mt-2 line-clamp-2 text-sm text-foreground-muted">{item.meta}</p> : null}
          {item.footerNote ? <p className="mt-1.5 text-xs text-foreground-subtle">{item.footerNote}</p> : null}
        </CardContent>

        {(typeof item.rating === "number" || item.priceLabel) ? (
          <CardFooter className="mt-auto flex items-center gap-1.5 px-4 pb-4 pt-0 text-sm">
            {typeof item.rating === "number" ? (
              <span className="inline-flex items-center gap-1 text-foreground">
                <Star className="size-3.5 fill-current text-primary" aria-hidden="true" />
                <span className="font-medium">{item.rating.toFixed(1)}</span>
                {item.reviewCount ? <span className="text-foreground-muted">({item.reviewCount})</span> : null}
              </span>
            ) : null}

            {item.priceLabel ? (
              <span className={cn("ml-auto text-sm text-foreground", typeof item.rating !== "number" && "ml-0")}>
                <span className="font-semibold">{item.priceLabel}</span>
                {item.priceSuffix ? <span className="text-foreground-muted"> {item.priceSuffix}</span> : null}
              </span>
            ) : null}
          </CardFooter>
        ) : (
          <div className="pb-4" />
        )}
      </div>
    </Card>
  );
}

export function CarouselRow({ title, description, action, items, className, beforeCards }: CarouselRowProps) {
  const scrollContainer = React.useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    const node = scrollContainer.current;
    if (!node) return;
    const amount = Math.max(node.clientWidth * 0.75, 280);
    node.scrollBy({ left: direction === "left" ? -amount : amount, behavior: "smooth" });
  };

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-10 flex flex-col gap-4 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">{title}</h2>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-full"
            onClick={() => scroll("left")}
            aria-label="Scroll left"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="rounded-full"
            onClick={() => scroll("right")}
            aria-label="Scroll right"
          >
            <ChevronRight className="size-4" />
          </Button>
          {action}
        </div>
      </div>

      {beforeCards ? <div className="mb-6">{beforeCards}</div> : null}

      <div
        ref={scrollContainer}
        className="no-scrollbar -mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 pb-2"
      >
        {items.map((item) => (
          <div key={item.id} className="w-[72%] flex-none snap-start sm:w-[52%] md:w-[38%] lg:w-[calc(25%-15px)] xl:w-[calc(25%-15px)]">
            <Link href={item.href} className="block h-full rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              <CarouselItemCard item={item} />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
