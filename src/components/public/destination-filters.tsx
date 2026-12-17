"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { TRAVEL_CATEGORIES } from "@/lib/constants";

export function DestinationFilters({
  q,
  country,
  category,
  countries,
}: {
  q?: string;
  country?: string;
  category?: string;
  countries: string[];
}) {
  const [open, setOpen] = useState(false);
  const activeCount = [q, country, category].filter(Boolean).length;
  const hasFilters = activeCount > 0;

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const countryOptions = [{ value: "", label: "All countries" }, ...countries.map((item) => ({ value: item, label: item }))];
  const categoryOptions = [{ value: "", label: "All styles" }, ...TRAVEL_CATEGORIES.map((item) => ({ value: item, label: item }))];

  const filterFields = (prefix: string) => (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-search`} className="flex items-center gap-1.5 text-xs text-foreground-muted">
          <Search className="size-3.5" aria-hidden="true" /> Search destinations
        </Label>
        <Input id={`${prefix}-search`} name="q" defaultValue={q ?? ""} placeholder="Country, region or place" className="h-12 bg-background" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-country`} className="flex items-center gap-1.5 text-xs text-foreground-muted">
          <SlidersHorizontal className="size-3.5" aria-hidden="true" /> Country
        </Label>
        <SelectField
          id={`${prefix}-country`}
          name="country"
          defaultValue={country ?? ""}
          ariaLabel="Country"
          placeholder="All countries"
          placement="bottom"
          menuClassName="max-h-48"
          buttonClassName="h-12 bg-transparent"
          options={countryOptions}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${prefix}-category`} className="text-xs text-foreground-muted">
          Travel style
        </Label>
        <SelectField
          id={`${prefix}-category`}
          name="category"
          defaultValue={category ?? ""}
          ariaLabel="Travel style"
          placeholder="All styles"
          placement="bottom"
          menuClassName="max-h-48"
          buttonClassName="h-12 bg-transparent"
          options={categoryOptions}
        />
      </div>
    </>
  );

  return (
    <>
      <form action="/destinations" method="get" className="hidden rounded-card border border-border bg-surface p-5 md:block">
        <div className="grid gap-4 md:grid-cols-[1.6fr_1fr_1fr_auto] md:items-end">
          {filterFields("desktop-dest")}
          <div className="flex gap-2">
            <Button type="submit" size="lg" className="h-12 flex-none">
              <Search className="size-4" aria-hidden="true" /> Search
            </Button>
            {hasFilters ? (
              <ButtonLink href="/destinations" variant="outline" size="lg" className="h-12">
                Clear
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </form>

      <div className="flex justify-end md:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={activeCount ? `Filters, ${activeCount} active` : "Filters"}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="relative inline-flex size-12 items-center justify-center rounded-field border border-border bg-surface text-foreground shadow-xs transition-colors hover:bg-surface-muted"
        >
          <SlidersHorizontal className="size-5" aria-hidden="true" />
          {activeCount ? (
            <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-pill bg-primary text-[11px] font-semibold text-primary-foreground">
              {activeCount}
            </span>
          ) : null}
        </button>
      </div>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-[60] md:hidden">
              <button
                type="button"
                aria-label="Close filters"
                tabIndex={-1}
                onClick={() => setOpen(false)}
                className="absolute inset-0 animate-[overlay-in_200ms_ease-out] bg-overlay"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Filter destinations"
                data-lenis-prevent
                className="absolute inset-x-0 bottom-0 max-h-[88dvh] animate-[sheet-in_240ms_cubic-bezier(0.22,1,0.36,1)] overflow-y-auto overscroll-contain rounded-t-hero border-t border-border bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-floating"
              >
                <div className="mx-auto mb-2 h-1.5 w-10 rounded-pill bg-border" aria-hidden="true" />
                <div className="flex items-center justify-between gap-3 pb-4">
                  <h2 className="text-lg font-semibold tracking-tight text-foreground">Filters</h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close filters"
                    className="inline-flex size-10 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted"
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </div>
                <form action="/destinations" method="get" className="grid gap-4">
                  {filterFields("mobile-dest")}
                  <div className="flex gap-2 pt-1">
                    <Button type="submit" size="lg" className="h-12 flex-1">
                      <Search className="size-4" aria-hidden="true" /> Search
                    </Button>
                    {hasFilters ? (
                      <ButtonLink href="/destinations" variant="outline" size="lg" className="h-12">
                        Clear
                      </ButtonLink>
                    ) : null}
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
