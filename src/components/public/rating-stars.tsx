import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function RatingStars({ rating, className, size = "size-3.5" }: { rating: number; className?: string; size?: string }) {
  const rounded = Math.round(rating);
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-primary", className)} aria-label={`${rating.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(size, star <= rounded ? "fill-current" : "opacity-30")}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}
