import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  currentPage,
  totalPages,
  basePath,
  searchParams,
  className,
}: {
  currentPage: number;
  totalPages: number;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
  className?: string;
}) {
  if (totalPages <= 1) return null;
  const hrefFor = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams ?? {})) {
      if (value && key !== "page") params.set(key, value);
    }
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (page) => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1,
  );

  return (
    <nav aria-label="Pagination" className={cn("flex items-center justify-center gap-1.5", className)}>
      {currentPage > 1 ? (
        <Link
          href={hrefFor(currentPage - 1)}
          aria-label="Previous page"
          className="flex size-10 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
      {pages.map((page, index) => {
        const previous = pages[index - 1];
        const gap = previous && page - previous > 1;
        return (
          <span key={page} className="flex items-center gap-1.5">
            {gap ? <span className="px-1 text-sm text-foreground-subtle">…</span> : null}
            <Link
              href={hrefFor(page)}
              aria-current={page === currentPage ? "page" : undefined}
              className={cn(
                "flex size-10 items-center justify-center rounded-pill text-sm font-medium transition-colors",
                page === currentPage
                  ? "bg-primary text-primary-foreground"
                  : "border border-border bg-surface text-foreground hover:bg-surface-muted",
              )}
            >
              {page}
            </Link>
          </span>
        );
      })}
      {currentPage < totalPages ? (
        <Link
          href={hrefFor(currentPage + 1)}
          aria-label="Next page"
          className="flex size-10 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted"
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      ) : null}
    </nav>
  );
}
