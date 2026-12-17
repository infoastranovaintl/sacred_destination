"use client";

import { Check, Minus, Plus, UserRound, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export type TravellerCounts = { adults: number; children: number; infants: number };

const PRESETS: Array<{ id: string; label: string; hint: string; counts: TravellerCounts; icon: typeof Users }> = [
  { id: "solo", label: "Solo", hint: "Just me", counts: { adults: 1, children: 0, infants: 0 }, icon: UserRound },
  { id: "couple", label: "Couple", hint: "Two adults", counts: { adults: 2, children: 0, infants: 0 }, icon: Users },
  { id: "family", label: "Family", hint: "2 adults, 2 children", counts: { adults: 2, children: 2, infants: 0 }, icon: Users },
  { id: "group", label: "Group", hint: "Four adults", counts: { adults: 4, children: 0, infants: 0 }, icon: Users },
];

const ROWS: Array<{
  key: keyof TravellerCounts;
  label: string;
  hint: string;
  min: number;
  max: number;
}> = [
  { key: "adults", label: "Adults", hint: "Age 12 and over", min: 1, max: 20 },
  { key: "children", label: "Children", hint: "Age 2–11", min: 0, max: 20 },
  { key: "infants", label: "Infants", hint: "Under 2 years", min: 0, max: 10 },
];

function clampCounts(counts: TravellerCounts, maxTravellers?: number): TravellerCounts {
  let adults = Math.min(20, Math.max(1, counts.adults));
  let children = Math.min(20, Math.max(0, counts.children));
  let infants = Math.min(10, Math.max(0, counts.infants));

  if (maxTravellers && maxTravellers > 0) {
    let excess = adults + children + infants - maxTravellers;
    if (excess > 0) {
      const cut = Math.min(infants, excess);
      infants -= cut;
      excess -= cut;
    }
    if (excess > 0) {
      const cut = Math.min(children, excess);
      children -= cut;
      excess -= cut;
    }
    if (excess > 0) adults = Math.max(1, adults - excess);
  }

  return { adults, children, infants };
}

export function TravellerSelector({
  value,
  onChange,
  onBeforeChange,
  minTravellers,
  maxTravellers,
}: {
  value: TravellerCounts;
  onChange: (next: TravellerCounts) => void;
  onBeforeChange?: () => void;
  minTravellers?: number;
  maxTravellers?: number;
}) {
  const { adults, children, infants } = value;
  const total = adults + children + infants;

  const apply = (next: TravellerCounts) => {
    onBeforeChange?.();
    onChange(clampCounts(next, maxTravellers));
  };

  const adjust = (key: keyof TravellerCounts, delta: number, min: number, max: number) => {
    const nextValue = value[key] + delta;
    if (delta > 0 && maxTravellers && total >= maxTravellers) return;
    if (nextValue < min || nextValue > max) return;
    apply({ ...value, [key]: nextValue });
  };

  const parts = [
    `${adults} adult${adults === 1 ? "" : "s"}`,
    children ? `${children} child${children === 1 ? "" : "ren"}` : null,
    infants ? `${infants} infant${infants === 1 ? "" : "s"}` : null,
  ].filter(Boolean);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
      <div className="rounded-panel border border-border bg-surface p-4 shadow-card sm:p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-subtle">Quick select</p>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {PRESETS.map((preset) => {
            const active =
              preset.counts.adults === adults && preset.counts.children === children && preset.counts.infants === infants;
            const Icon = preset.icon;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => apply(preset.counts)}
                aria-pressed={active}
                className={cn(
                  "group rounded-card border-2 p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                  active
                    ? "border-primary bg-primary-soft/40 shadow-sm"
                    : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/40",
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={cn(
                      "flex size-10 items-center justify-center rounded-field",
                      active ? "bg-primary text-primary-foreground" : "bg-surface-muted text-foreground-muted",
                    )}
                  >
                    <Icon className="size-[1.125rem]" aria-hidden="true" />
                  </span>
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border",
                      active ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-surface",
                    )}
                    aria-hidden="true"
                  >
                    {active ? <Check className="size-3" /> : null}
                  </span>
                </div>
                <p className="mt-4 text-sm font-semibold text-foreground">{preset.label}</p>
                <p className="mt-0.5 text-xs text-foreground-muted">{preset.hint}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-panel border border-border bg-surface p-4 shadow-card sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Travellers</p>
            <p className="mt-1 text-sm text-foreground-muted">{parts.join(" · ")}</p>
          </div>
          <span className="rounded-pill bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground">
            {total} {total === 1 ? "traveller" : "travellers"}
          </span>
        </div>

        <div className="mt-4 divide-y divide-border rounded-card border border-border">
          {ROWS.map((row) => {
            const count = value[row.key];
            const atMax = count >= row.max || (Boolean(maxTravellers) && total >= (maxTravellers ?? 0));
            return (
              <div key={row.key} className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{row.label}</p>
                  <p className="mt-0.5 text-xs text-foreground-muted">{row.hint}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${row.label.toLowerCase()}`}
                    disabled={count <= row.min}
                    onClick={() => adjust(row.key, -1, row.min, row.max)}
                    className="inline-flex size-10 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-40"
                  >
                    <Minus className="size-4" aria-hidden="true" />
                  </button>
                  <span className="w-7 text-center text-base font-semibold tabular-nums text-foreground" aria-live="polite">
                    {count}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${row.label.toLowerCase()}`}
                    disabled={atMax}
                    onClick={() => adjust(row.key, 1, row.min, row.max)}
                    className="inline-flex size-10 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-40"
                  >
                    <Plus className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <p className="text-foreground-muted">
            Total: <strong className="font-semibold text-foreground">{total} {total === 1 ? "traveller" : "travellers"}</strong>
          </p>
          {minTravellers && maxTravellers ? (
            <p className="text-xs text-foreground-muted">
              For this trip: {minTravellers}–{maxTravellers} travellers
            </p>
          ) : null}
        </div>
        {maxTravellers && total > maxTravellers ? (
          <p className="mt-2 text-sm font-medium text-danger" role="alert">
            Please reduce the group to {maxTravellers} travellers or fewer.
          </p>
        ) : null}
        {minTravellers && total < minTravellers ? (
          <p className="mt-2 text-sm font-medium text-danger" role="alert">
            This trip needs at least {minTravellers} {minTravellers === 1 ? "traveller" : "travellers"}.
          </p>
        ) : null}
      </div>
    </div>
  );
}
