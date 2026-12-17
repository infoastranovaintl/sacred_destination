import Link from "next/link";
import { Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, TableWrap, Td, Th, pageNumber, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS, ROLE_DEFINITIONS } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { listAdminUsers } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.USERS_VIEW, "/admin/users");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const role = param(sp, "role") ?? "";
  const status = param(sp, "status") ?? "";
  const page = pageNumber(sp);
  const result = await listAdminUsers({ q, role: role || undefined, status: status || undefined, page });

  return (
    <div>
      <PageHeader eyebrow="Users" title="Users & accounts" description="Manage customer and staff accounts, roles, and access." />
      <Flash searchParams={sp} />
      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_180px_180px_auto] xl:items-end">
        <div className="space-y-1.5"><Label htmlFor="q">Search</Label><Input id="q" name="q" defaultValue={q} placeholder="Name or email" /></div>
        <div className="space-y-1.5"><Label htmlFor="role">Role</Label><SelectField id="role" name="role" defaultValue={role} options={[{ value: "", label: "All roles" }, ...ROLE_DEFINITIONS.map((r) => ({ value: r.name, label: r.label }))]} /></div>
        <div className="space-y-1.5"><Label htmlFor="status">Status</Label><SelectField id="status" name="status" defaultValue={status} options={[{ value: "", label: "All statuses" }, ...["active", "disabled", "pending"].map((s) => ({ value: s, label: s }))]} /></div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>

      {result.items.length ? (
        <>
          <TableWrap>
            <thead className="border-b border-border bg-surface-muted/60"><tr><Th>User</Th><Th>Roles</Th><Th>Status</Th><Th>Bookings</Th><Th>Joined</Th><Th className="text-right">Action</Th></tr></thead>
            <tbody className="divide-y divide-border">
              {result.items.map((row) => (
                <tr key={row.user.id} className="hover:bg-surface-muted/40">
                  <Td><p className="font-medium text-foreground">{row.user.fullName}</p><p className="text-xs text-foreground-muted">{row.user.email}</p></Td>
                  <Td className="text-foreground-muted">{row.roles.length ? row.roles.join(", ") : "—"}</Td>
                  <Td><span className="inline-flex rounded-pill bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-foreground">{row.user.status}</span></Td>
                  <Td className="tabular-nums text-foreground-muted">{row.bookingCount}</Td>
                  <Td className="whitespace-nowrap text-foreground-muted">{formatDate(row.user.createdAt)}</Td>
                  <Td className="text-right"><ButtonLink href={`/admin/users/${row.user.id}`} variant="outline" size="sm">Manage</ButtonLink></Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination currentPage={result.page} totalPages={result.totalPages} basePath="/admin/users" searchParams={{ q: q || undefined, role: role || undefined, status: status || undefined }} className="mt-6" />
        </>
      ) : <EmptyState title="No users found" description="Try adjusting your filters." action={<ButtonLink href="/admin/users" variant="outline">Clear filters</ButtonLink>} />}
    </div>
  );
}
