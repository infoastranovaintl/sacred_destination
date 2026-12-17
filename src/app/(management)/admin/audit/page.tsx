import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, TableWrap, Td, Th, pageNumber, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { listAdminAuditLogs } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminAuditPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.AUDIT_VIEW, "/admin/audit");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const page = pageNumber(sp);
  const result = await listAdminAuditLogs({ q, page });

  return (
    <div>
      <PageHeader eyebrow="Audit log" title="Activity audit log" description="A record of important actions taken by users and the system." />
      <Flash searchParams={sp} />
      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="space-y-1.5"><Label htmlFor="q">Search</Label><Input id="q" name="q" defaultValue={q} placeholder="Action, description, actor" /></div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Search</Button>
      </form>
      {result.items.length ? (
        <>
          <TableWrap>
            <thead className="border-b border-border bg-surface-muted/60"><tr><Th>When</Th><Th>Actor</Th><Th>Action</Th><Th>Description</Th></tr></thead>
            <tbody className="divide-y divide-border">
              {result.items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-muted/40">
                  <Td className="whitespace-nowrap text-foreground-muted">{formatDateTime(item.createdAt)}</Td>
                  <Td className="text-foreground-muted">{item.actorEmail ?? "System"}</Td>
                  <Td><span className="font-medium text-foreground">{item.action}</span>{item.entityType ? <span className="ml-2 text-xs text-foreground-muted">({item.entityType})</span> : null}</Td>
                  <Td className="text-foreground-muted">{item.description}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination currentPage={result.page} totalPages={result.totalPages} basePath="/admin/audit" searchParams={{ q: q || undefined }} className="mt-6" />
        </>
      ) : <EmptyState title="No audit entries" description="Actions will be recorded here as the system is used." />}
    </div>
  );
}
