import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Panel } from "@/components/admin/ui";
import { deletePackageFormAction, savePackageFormAction } from "@/server/actions/admin-content-actions";
import { TRAVEL_CATEGORIES } from "@/lib/constants";

type DestinationOption = { id: string; name: string; country: string };
type MediaOption = { id: string; url: string; altText: string | null; title: string | null };
type Pkg = {
  id: string; destinationId: string; name: string; slug: string; shortDescription: string; fullDescription: string;
  coverMediaId: string | null; durationDays: number; durationNights: number; minTravellers: number; maxTravellers: number;
  departureInfo: string | null; accommodationDetails: string | null; transportationDetails: string | null; guideInfo: string | null;
  activities: string | null; additionalInfo: string | null; importantNotes: string | null; preparationRequirements: string | null;
  allowCustomDates: boolean; featured: boolean; status: string; seoTitle: string | null; seoDescription: string | null; sortOrder: number;
};
type OptionRow = { id: string; name: string; price: string; currency: string; category: string; description: string | null };
type DepartureRow = { id: string; departureDate: string; returnDate: string; price: string; currency: string; seatsTotal: number | null; seatsAvailable: number | null; status: string };
type GalleryRow = { mediaId: string };
type PricingRow = { currency: string; price: string; childPrice: string | null; infantPrice: string };
type ItineraryRow = { dayNumber: number; title: string; description: string };
type LineRow = { label: string };

export function PackageForm({
  pkg,
  destinations,
  mediaOptions,
  gallery = [],
  options = [],
  departures = [],
  pricing = [],
  itinerary = [],
  inclusions = [],
  exclusions = [],
  categories = [],
}: {
  pkg?: Pkg;
  destinations: DestinationOption[];
  mediaOptions: MediaOption[];
  gallery?: GalleryRow[];
  options?: OptionRow[];
  departures?: DepartureRow[];
  pricing?: PricingRow[];
  itinerary?: ItineraryRow[];
  inclusions?: LineRow[];
  exclusions?: LineRow[];
  categories?: string[];
}) {
  const usd = pricing.find((p) => p.currency === "USD");
  const npr = pricing.find((p) => p.currency === "NPR");
  const itineraryText = itinerary.map((i) => `${i.dayNumber} | ${i.title} | ${i.description}`).join("\n");
  const inclusionsText = inclusions.map((i) => i.label).join("\n");
  const exclusionsText = exclusions.map((i) => i.label).join("\n");
  return (
    <div className="space-y-6">
      <Panel title={pkg ? "Edit package" : "Package details"} description="Core package information used across the website and booking flow.">
        <form action={savePackageFormAction} className="space-y-5">
          {pkg ? <input type="hidden" name="id" value={pkg.id} /> : null}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-1.5 xl:col-span-2"><Label htmlFor="name">Package name</Label><Input id="name" name="name" defaultValue={pkg?.name ?? ""} required /></div>
            <div className="space-y-1.5"><Label htmlFor="slug">Slug</Label><Input id="slug" name="slug" defaultValue={pkg?.slug ?? ""} placeholder="auto-from-name" /></div>
            <div className="space-y-1.5"><Label htmlFor="destinationId">Destination</Label>
              <SelectField
                id="destinationId"
                name="destinationId"
                defaultValue={pkg?.destinationId ?? ""}
                required
                options={[
                  { value: "", label: "Select destination" },
                  ...destinations.map((d) => ({ value: d.id, label: `${d.name} (${d.country})` })),
                ]}
              />
            </div>
            <div className="space-y-1.5"><Label htmlFor="status">Status</Label>
              <SelectField
                id="status"
                name="status"
                defaultValue={pkg?.status ?? "draft"}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Published" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            </div>
            <div className="space-y-1.5"><Label htmlFor="sortOrder">Sort order</Label><Input id="sortOrder" name="sortOrder" type="number" defaultValue={pkg?.sortOrder ?? 0} /></div>
            <div className="space-y-1.5"><Label htmlFor="durationDays">Duration (days)</Label><Input id="durationDays" name="durationDays" type="number" min="1" defaultValue={pkg?.durationDays ?? 1} required /></div>
            <div className="space-y-1.5"><Label htmlFor="durationNights">Duration (nights)</Label><Input id="durationNights" name="durationNights" type="number" min="0" defaultValue={pkg?.durationNights ?? 0} required /></div>
            <div className="space-y-1.5"><Label htmlFor="minTravellers">Min travellers</Label><Input id="minTravellers" name="minTravellers" type="number" min="1" defaultValue={pkg?.minTravellers ?? 1} required /></div>
            <div className="space-y-1.5"><Label htmlFor="maxTravellers">Max travellers</Label><Input id="maxTravellers" name="maxTravellers" type="number" min="1" defaultValue={pkg?.maxTravellers ?? 12} required /></div>
            <div className="space-y-1.5"><Label htmlFor="coverMediaId">Cover image</Label>
              <SelectField
                id="coverMediaId"
                name="coverMediaId"
                defaultValue={pkg?.coverMediaId ?? ""}
                options={[
                  { value: "", label: "No cover image" },
                  ...mediaOptions.map((m) => ({ value: m.id, label: m.title || m.altText || m.url })),
                ]}
              />
            </div>
            <div className="space-y-1.5 md:col-span-2 xl:col-span-3"><Label htmlFor="shortDescription">Short description</Label><Textarea id="shortDescription" name="shortDescription" rows={3} defaultValue={pkg?.shortDescription ?? ""} required /></div>
            <div className="space-y-1.5 md:col-span-2 xl:col-span-3"><Label htmlFor="fullDescription">Full description</Label><Textarea id="fullDescription" name="fullDescription" rows={8} defaultValue={pkg?.fullDescription ?? ""} required /></div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="priceUSD">Price USD (adult)</Label><Input id="priceUSD" name="priceUSD" type="number" step="0.01" min="0" placeholder="0.00" defaultValue={usd?.price ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="childUSD">Child USD</Label><Input id="childUSD" name="childUSD" type="number" step="0.01" min="0" defaultValue={usd?.childPrice ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="infantUSD">Infant USD</Label><Input id="infantUSD" name="infantUSD" type="number" step="0.01" min="0" defaultValue={usd?.infantPrice ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="priceNPR">Price NPR (adult)</Label><Input id="priceNPR" name="priceNPR" type="number" step="0.01" min="0" defaultValue={npr?.price ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="childNPR">Child NPR</Label><Input id="childNPR" name="childNPR" type="number" step="0.01" min="0" defaultValue={npr?.childPrice ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="infantNPR">Infant NPR</Label><Input id="infantNPR" name="infantNPR" type="number" step="0.01" min="0" defaultValue={npr?.infantPrice ?? ""} /></div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="itinerary">Itinerary (one line per day: `1 | Title | Description`)</Label><Textarea id="itinerary" name="itinerary" rows={8} defaultValue={itineraryText} placeholder={"1 | Arrival | Welcome and transfer\n2 | Explore | Guided day tour"} /></div>
            <div className="space-y-1.5"><Label htmlFor="inclusions">Inclusions (one per line)</Label><Textarea id="inclusions" name="inclusions" rows={8} defaultValue={inclusionsText} /></div>
            <div className="space-y-1.5"><Label htmlFor="exclusions">Exclusions (one per line)</Label><Textarea id="exclusions" name="exclusions" rows={6} defaultValue={exclusionsText} /></div>
            <div className="space-y-1.5"><Label htmlFor="importantNotes">Important notes</Label><Textarea id="importantNotes" name="importantNotes" rows={6} defaultValue={pkg?.importantNotes ?? ""} /></div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <div className="space-y-1.5"><Label htmlFor="departureInfo">Departure info</Label><Input id="departureInfo" name="departureInfo" defaultValue={pkg?.departureInfo ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="accommodationDetails">Accommodation</Label><Input id="accommodationDetails" name="accommodationDetails" defaultValue={pkg?.accommodationDetails ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="transportationDetails">Transportation</Label><Input id="transportationDetails" name="transportationDetails" defaultValue={pkg?.transportationDetails ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="guideInfo">Guide info</Label><Input id="guideInfo" name="guideInfo" defaultValue={pkg?.guideInfo ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="activities">Activities</Label><Input id="activities" name="activities" defaultValue={pkg?.activities ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="additionalInfo">Additional info</Label><Input id="additionalInfo" name="additionalInfo" defaultValue={pkg?.additionalInfo ?? ""} /></div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Categories</p>
            <div className="flex flex-wrap gap-3">
              {TRAVEL_CATEGORIES.map((cat) => (
                <label key={cat} className="inline-flex items-center gap-2 rounded-pill border border-border bg-background px-3 py-2 text-sm">
                  <input type="checkbox" name="categories" value={cat} defaultChecked={categories.includes(cat)} className="size-4 accent-[var(--color-primary)]" />
                  <span>{cat}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="galleryMediaIds">Gallery media IDs (comma/newline separated)</Label>
            <Textarea id="galleryMediaIds" name="galleryMediaIds" rows={3} defaultValue={gallery.map((g) => g.mediaId).join("\n")} placeholder="Paste media IDs (from Media Library)" />
            <p className="text-xs text-foreground-muted">Tip: copy IDs from Media Library for now. ({mediaOptions.length} media items available)</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="seoTitle">SEO title</Label><Input id="seoTitle" name="seoTitle" defaultValue={pkg?.seoTitle ?? ""} /></div>
            <div className="space-y-1.5"><Label htmlFor="seoDescription">SEO description</Label><Input id="seoDescription" name="seoDescription" defaultValue={pkg?.seoDescription ?? ""} /></div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" name="featured" defaultChecked={pkg?.featured ?? false} className="size-4 accent-[var(--color-primary)]" /> Featured</label>
            <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" name="allowCustomDates" defaultChecked={pkg?.allowCustomDates ?? true} className="size-4 accent-[var(--color-primary)]" /> Allow custom dates</label>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit">{pkg ? "Save package" : "Create package"}</Button>
          </div>
        </form>
        {pkg ? (
          <form action={deletePackageFormAction} className="mt-4 border-t border-border pt-4">
            <input type="hidden" name="id" value={pkg.id} />
            <Button type="submit" variant="ghost">Delete package</Button>
          </form>
        ) : null}
      </Panel>

      {pkg ? (
        <Panel title="Existing options & departures" description="For advanced option/departure management, use the existing actions/API (this form covers core package details).">
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold text-foreground">Add-ons ({options.length})</p>
              <ul className="mt-3 space-y-2 text-sm text-foreground-muted">
                {options.length ? options.map((o) => <li key={o.id} className="rounded-field border border-border bg-background px-3 py-2">{o.name} · {o.currency} {o.price} <span className="text-xs">({o.category})</span></li>) : <li>No add-ons yet.</li>}
              </ul>
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Departures ({departures.length})</p>
              <ul className="mt-3 space-y-2 text-sm text-foreground-muted">
                {departures.length ? departures.map((d) => <li key={d.id} className="rounded-field border border-border bg-background px-3 py-2">{d.departureDate} → {d.returnDate} · {d.seatsTotal ?? "—"} seats <span className="text-xs">({d.status})</span></li>) : <li>No departures yet.</li>}
              </ul>
            </div>
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
