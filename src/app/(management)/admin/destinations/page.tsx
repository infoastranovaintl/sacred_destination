import Link from "next/link";
import { ExternalLink, Plus, Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { ContentStatusBadge, Flash, TableWrap, Td, Th, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listAdminDestinations } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminDestinationsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.DESTINATIONS_MANAGE, "/admin/destinations");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const status = param(sp, "status") ?? "";
  const rows = await listAdminDestinations({ q, status: status || undefined });
  const weights = { draft: 0, published: 1, archived: 2 } as const;
  const sorted = [...rows].sort((a, b) => weights[b.dest.status] - weights[a.dest.status]);

  return (
    <div>
      <PageHeader
        eyebrow="Destinations"
        title="Destinations"
        description="The places travellers can explore. Publish a destination before its packages become visible on the website."
        actions={<ButtonLink href="/admin/destinations/new"><Plus className="size-4" aria-hidden="true" /> New destination</ButtonLink>}
      />
      <Flash searchParams={sp} />

      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="dest-q">Search</Label>
          <Input id="dest-q" name="q" defaultValue={q} placeholder="Name or country" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dest-status-filter">Status</Label>
          <SelectField
            id="dest-status-filter"
            name="status"
            defaultValue={status}
            options={[
              { value: "", label: "All statuses" },
              { value: "published", label: "Published" },
              { value: "draft", label: "Draft" },
              { value: "archived", label: "Archived" },
            ]}
          />
        </div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>

      {sorted.length ? (
        <TableWrap>
          <thead className="border-b border-border bg-surface-muted/60">
            <tr>
              <Th>Destination</Th>
              <Th>Country / region</Th>
              <Th>Status</Th>
              <Th>Featured</Th>
              <Th className="text-right">Packages</Th>
              <Th className="text-right">Order</Th>
              <Th></Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sorted.map(({ dest, coverUrl, packageCount }) => (
              <tr key={dest.id} className="hover:bg-surface-muted/40">
                <Td>
                  <div className="flex items-center gap-3">
                    <span className="relative block h-11 w-16 shrink-0 overflow-hidden rounded-field bg-surface-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={coverUrl ?? "/images/seed/hero.jpg"} alt={dest.name} className="h-full w-full object-cover" loading="lazy" />
                    </span>
                    <div className="min-w-0">
                      <Link href={`/admin/destinations/${dest.id}`} className="font-semibold text-foreground hover:text-primary">{dest.name}</Link>
                      <p className="text-xs text-foreground-muted">/{dest.slug}</p>
                    </div>
                  </div>
                </Td>
                <Td className="text-foreground-muted">{dest.country}{dest.region ? ` · ${dest.region}` : ""}</Td>
                <Td><ContentStatusBadge status={dest.status} /></Td>
                <Td>{dest.featured ? <span className="text-sm font-medium text-accent">Featured</span> : <span className="text-sm text-foreground-subtle">—</span>}</Td>
                <Td className="text-right tabular-nums">{packageCount}</Td>
                <Td className="text-right tabular-nums text-foreground-muted">{dest.sortOrder}</Td>
                <Td>
                  <div className="flex items-center justify-end gap-2">
                    {dest.status === "published" ? (
                      <Link href={`/destinations/${dest.slug}`} target="_blank" aria-label={`View ${dest.name} on the website`} className="inline-flex size-8 items-center justify-center rounded-pill text-foreground-muted hover:bg-surface-muted hover:text-primary">
                        <ExternalLink className="size-4" aria-hidden="true" />
                      </Link>
                    ) : null}
                    <ButtonLink href={`/admin/destinations/${dest.id}`} variant="outline" size="sm">Edit</ButtonLink>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : (
        <EmptyState
          title="No destinations found"
          description={q || status ? "Try a different filter, or clear the search." : "Create your first destination to start building the collection."}
          action={<ButtonLink href={q || status ? "/admin/destinations" : "/admin/destinations/new"} variant="outline">{q || status ? "Clear filters" : "New destination"}</ButtonLink>}
        />
      )}
    </div>
  );
}
