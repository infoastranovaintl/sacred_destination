import Link from "next/link";
import { TRAVEL_CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "@/components/ui/category-icon";

export function PackageFilters({
  activeCategory,
  basePath = "/packages",
  anchor,
  preserveParams,
}: {
  activeCategory?: string;
  basePath?: string;
  anchor?: string;
  preserveParams?: Record<string, string | undefined>;
}) {
  const hrefFor = (category?: string) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(preserveParams ?? {})) {
      if (value && key !== "category" && key !== "page") params.set(key, value);
    }
    if (category) params.set("category", category);
    const query = params.toString();
    const hash = anchor ? `#${anchor}` : "";
    return `${basePath}${query ? `?${query}` : ""}${hash}`;
  };

  const options = [{ label: "All Places", value: undefined as string | undefined }, ...TRAVEL_CATEGORIES.map((category) => ({ label: category, value: category as string | undefined }))];

  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="navigation" aria-label="Filter trips by travel style">
      {options.map((option) => {
        const active = (option.value ?? undefined) === (activeCategory ?? undefined);
        return (
          <Link
            key={option.label}
            href={hrefFor(option.value)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
            )}
          >
            {option.value ? <CategoryIcon category={option.value} className="size-4" /> : null}
            {option.label}
          </Link>
        );
      })}
    </div>
  );
}
