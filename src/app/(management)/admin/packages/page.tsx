import { Plus, Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, TableWrap, Td, Th, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatMoney } from "@/lib/currency";
import { listAdminPackages } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminPackagesPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.PACKAGES_MANAGE, "/admin/packages");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const status = param(sp, "status") ?? "";
  const items = await listAdminPackages({ q, status: status || undefined });
  return (
    <div>
      <PageHeader eyebrow="Packages" title="Travel packages" description="Manage journeys, pricing, departures, and add-ons." actions={<ButtonLink href="/admin/packages/new"><Plus className="size-4" aria-hidden="true" /> New package</ButtonLink>} />
      <Flash searchParams={sp} />
      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-[minmax(0,1fr)_200px_auto] md:items-end">
        <div className="space-y-1.5"><Label htmlFor="q">Search</Label><Input id="q" name="q" defaultValue={q} placeholder="Package name or slug" /></div>
        <div className="space-y-1.5"><Label htmlFor="status">Status</Label><SelectField id="status" name="status" defaultValue={status} options={[{ value: "", label: "All statuses" }, ...["draft", "published", "archived"].map((s) => ({ value: s, label: s }))]} /></div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>
      {items.length ? (
        <TableWrap>
          <thead className="border-b border-border bg-surface-muted/60"><tr><Th>Package</Th><Th>Destination</Th><Th>Duration</Th><Th>From</Th><Th>Status</Th><Th className="text-right">Action</Th></tr></thead>
          <tbody className="divide-y divide-border">
            {items.map((row) => (
              <tr key={row.pkg.id} className="hover:bg-surface-muted/40">
                <Td><p className="font-medium text-foreground">{row.pkg.name}</p><p className="text-xs text-foreground-muted">/{row.pkg.slug}</p></Td>
                <Td className="text-foreground-muted">{row.destinationName ?? "—"}</Td>
                <Td className="text-foreground-muted">{row.pkg.durationDays} days</Td>
                <Td className="text-foreground-muted">{row.usdPrice ? formatMoney(row.usdPrice, "USD") : row.nprPrice ? formatMoney(row.nprPrice, "NPR") : "—"}</Td>
                <Td className="capitalize text-foreground-muted">{row.pkg.status}</Td>
                <Td className="text-right"><ButtonLink href={`/admin/packages/${row.pkg.id}`} variant="outline" size="sm">Edit</ButtonLink></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : <EmptyState title="No packages yet" description="Create a package for a destination." action={<ButtonLink href="/admin/packages/new">New package</ButtonLink>} />}
    </div>
  );
}
