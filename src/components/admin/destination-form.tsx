import Link from "next/link";
import { ExternalLink, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmSubmitButton } from "@/components/ui/confirm-submit-button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Panel } from "@/components/admin/ui";
import { TRAVEL_CATEGORIES } from "@/lib/constants";
import { saveDestinationFormAction, deleteDestinationFormAction } from "@/server/actions/admin-content-actions";

export type DestinationFormValues = {
  id: string;
  name: string;
  slug: string;
  country: string;
  region: string | null;
  shortDescription: string;
  fullDescription: string;
  bestTimeToVisit: string | null;
  travelInfo: string | null;
  popularActivities: string[];
  coverMediaId: string | null;
  featured: boolean;
  status: "draft" | "published" | "archived";
  seoTitle: string | null;
  seoDescription: string | null;
  sortOrder: number;
  categories: string[];
  galleryMediaIds: string[];
};

export type MediaOption = { id: string; url: string; altText: string; title: string | null; folder: string };

export function MediaGalleryPicker({ mediaOptions, selectedIds, name = "galleryMediaIds", emptyHint }: { mediaOptions: MediaOption[]; selectedIds: string[]; name?: string; emptyHint?: string }) {
  if (!mediaOptions.length) {
    return <p className="rounded-field border border-dashed border-border-strong px-4 py-3 text-sm text-foreground-muted">{emptyHint ?? "No images in the media library yet. Upload images under Media library first."}</p>;
  }
  return (
    <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto rounded-field border border-border bg-background p-3 sm:grid-cols-3">
      {mediaOptions.map((item) => (
        <label key={item.id} className="flex cursor-pointer items-start gap-2 rounded-field p-1.5 text-xs text-foreground hover:bg-surface-muted">
          <input type="checkbox" name={name} value={item.id} defaultChecked={selectedIds.includes(item.id)} className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]" />
          <span className="min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt={item.altText || item.title || "Media thumbnail"} className="h-12 w-full rounded-sm object-cover" loading="lazy" />
            <span className="mt-1 block truncate text-[11px] text-foreground-muted">{item.title || item.altText || "Untitled image"}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export function DestinationForm({ destination, mediaOptions }: { destination: DestinationFormValues | null; mediaOptions: MediaOption[] }) {
  const editing = Boolean(destination);
  const selectedCategories = new Set(destination?.categories ?? []);
  const coverUrl = destination?.coverMediaId ? mediaOptions.find((item) => item.id === destination.coverMediaId)?.url : undefined;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_350px]">
      <form id="destination-form" action={saveDestinationFormAction} className="min-w-0 space-y-6">
        {destination ? <input type="hidden" name="id" value={destination.id} /> : null}
        <Panel title="Destination content">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormRow label="Name" htmlFor="dest-name" required>
              <Input id="dest-name" name="name" defaultValue={destination?.name ?? ""} required maxLength={180} />
            </FormRow>
            <FormRow label="Slug" htmlFor="dest-slug" hint="Public URL: /destinations/your-slug. Leave empty to generate it from the name.">
              <Input id="dest-slug" name="slug" defaultValue={destination?.slug ?? ""} maxLength={180} placeholder="e.g. santorini" />
            </FormRow>
            <FormRow label="Country" htmlFor="dest-country" required>
              <Input id="dest-country" name="country" defaultValue={destination?.country ?? ""} required maxLength={100} />
            </FormRow>
            <FormRow label="Region (optional)" htmlFor="dest-region">
              <Input id="dest-region" name="region" defaultValue={destination?.region ?? ""} maxLength={140} placeholder="e.g. Cyclades" />
            </FormRow>
          </div>
          <div className="mt-5 space-y-5">
            <FormRow label="Short description" htmlFor="dest-short" hint="Shown on destination cards and in search results." required>
              <Textarea id="dest-short" name="shortDescription" rows={3} defaultValue={destination?.shortDescription ?? ""} required maxLength={1200} />
            </FormRow>
            <FormRow label="Full description" htmlFor="dest-full" hint="Main editorial description on the destination page. Separate paragraphs with a blank line." required>
              <Textarea id="dest-full" name="fullDescription" rows={8} defaultValue={destination?.fullDescription ?? ""} required />
            </FormRow>
          </div>
        </Panel>

        <Panel title="Travel information">
          <div className="space-y-5">
            <FormRow label="Best time to visit" htmlFor="dest-best-time">
              <Input id="dest-best-time" name="bestTimeToVisit" defaultValue={destination?.bestTimeToVisit ?? ""} maxLength={200} placeholder="e.g. April to June, September to October" />
            </FormRow>
            <FormRow label="Travel info" htmlFor="dest-travel-info" hint="Practical notes on visas, getting around, altitude or what to pack.">
              <Textarea id="dest-travel-info" name="travelInfo" rows={4} defaultValue={destination?.travelInfo ?? ""} />
            </FormRow>
            <FormRow label="Popular activities" htmlFor="dest-activities" hint="One activity per line.">
              <Textarea id="dest-activities" name="popularActivities" rows={4} defaultValue={(destination?.popularActivities ?? []).join("\n")} placeholder={"Caldera sunset walk\nWine tasting\nSailing day trip"} />
            </FormRow>
            <fieldset>
              <legend className="text-sm font-medium text-foreground">Travel styles</legend>
              <p className="mt-0.5 text-xs text-foreground-muted">Used for filtering on the destinations page.</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
                {TRAVEL_CATEGORIES.map((category) => (
                  <label key={category} className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                    <input type="checkbox" name="categories" value={category} defaultChecked={selectedCategories.has(category)} className="size-4 accent-[var(--color-primary)]" />
                    {category}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        </Panel>

        <Panel title="Search appearance" description="Optional overrides for search engines. Leave empty to use the name and short description.">
          <div className="space-y-5">
            <FormRow label="SEO title" htmlFor="dest-seo-title">
              <Input id="dest-seo-title" name="seoTitle" defaultValue={destination?.seoTitle ?? ""} maxLength={180} />
            </FormRow>
            <FormRow label="SEO description" htmlFor="dest-seo-description">
              <Textarea id="dest-seo-description" name="seoDescription" rows={2} defaultValue={destination?.seoDescription ?? ""} maxLength={320} />
            </FormRow>
          </div>
        </Panel>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg"><Save className="size-4" aria-hidden="true" /> {editing ? "Save destination" : "Create destination"}</Button>
          <Link href="/admin/destinations" className="text-sm font-medium text-foreground-muted underline-offset-4 hover:text-foreground hover:underline">Cancel</Link>
          {destination && destination.status === "published" ? (
            <Link href={`/destinations/${destination.slug}`} target="_blank" className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
              View public page <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </form>

      <aside className="space-y-6 xl:sticky xl:top-24">
        <Panel title="Publishing">
          <div className="space-y-5">
            <FormRow label="Status" htmlFor="dest-status" hint="Only published destinations and packages with published destinations appear publicly.">
              <SelectField
                id="dest-status"
                name="status"
                form="destination-form"
                defaultValue={destination?.status ?? "draft"}
                options={[
                  { value: "draft", label: "Draft" },
                  { value: "published", label: "Published" },
                  { value: "archived", label: "Archived" },
                ]}
              />
            </FormRow>
            <FormRow label="Sort order" htmlFor="dest-sort" hint="Lower numbers appear first.">
              <Input id="dest-sort" name="sortOrder" type="number" form="destination-form" min={-999} max={999} defaultValue={destination?.sortOrder ?? 0} />
            </FormRow>
            <label className="flex items-center gap-2.5 text-sm text-foreground">
              <input type="checkbox" name="featured" form="destination-form" defaultChecked={destination?.featured ?? false} className="size-4 accent-[var(--color-primary)]" /> Feature on the homepage
            </label>
          </div>
        </Panel>

        <Panel title="Cover image">
          <div className="space-y-4">
            {coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={coverUrl} alt="Current cover" className="aspect-[16/10] w-full rounded-card border border-border object-cover" />
            ) : (
              <p className="rounded-field border border-dashed border-border-strong px-4 py-3 text-sm text-foreground-muted">No cover image selected. A default image is used on the website.</p>
            )}
            <FormRow label="Cover image" htmlFor="dest-cover">
              <SelectField
                id="dest-cover"
                name="coverMediaId"
                form="destination-form"
                defaultValue={destination?.coverMediaId ?? ""}
                options={[
                  { value: "", label: "Use default image" },
                  ...mediaOptions.map((item) => ({ value: item.id, label: item.title || item.altText || item.url })),
                ]}
              />
            </FormRow>
          </div>
        </Panel>

        <Panel title="Gallery" description="Images shown in the photo gallery on the destination page.">
          <MediaGalleryPicker mediaOptions={mediaOptions} selectedIds={destination?.galleryMediaIds ?? []} />
        </Panel>

        {destination ? (
          <Panel title="Delete destination">
            <form action={deleteDestinationFormAction} className="space-y-3">
              <input type="hidden" name="id" value={destination.id} />
              <p className="text-xs leading-relaxed text-foreground-muted">Deletion is permanent and only possible when the destination has no packages. Archiving hides it from the website while keeping its history.</p>
              <ConfirmSubmitButton
                variant="danger-soft"
                size="sm"
                title="Delete this destination?"
                description="This permanently removes the destination, its gallery links and categories. This cannot be undone."
                confirmLabel="Delete destination"
              >
                <Trash2 className="size-4" aria-hidden="true" /> Delete destination
              </ConfirmSubmitButton>
            </form>
          </Panel>
        ) : null}
      </aside>
    </div>
  );
}
