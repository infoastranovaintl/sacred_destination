import Link from "next/link";
import { Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, TableWrap, Td, Th, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { listAdminSupport } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";
const STATUSES = ["open", "in_progress", "waiting_customer", "resolved", "closed"] as const;

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.SUPPORT_MANAGE, "/admin/support");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const status = param(sp, "status") ?? "";
  const items = await listAdminSupport({ q, status: status || undefined });

  return (
    <div>
      <PageHeader eyebrow="Support" title="Support tickets" description="Customer support conversations. Reply, assign, and resolve issues." />
      <Flash searchParams={sp} />
      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="q">Search</Label>
          <Input id="q" name="q" defaultValue={q} placeholder="Ticket, subject, customer" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">Status</Label>
          <SelectField
            id="status"
            name="status"
            defaultValue={status}
            options={[
              { value: "", label: "All statuses" },
              ...STATUSES.map((s) => ({ value: s, label: s.replaceAll("_", " ") })),
            ]}
          />
        </div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>

      {items.length ? (
        <TableWrap>
          <thead className="border-b border-border bg-surface-muted/60">
            <tr><Th>Ticket</Th><Th>Customer</Th><Th>Status</Th><Th>Assigned</Th><Th>Updated</Th><Th className="text-right">Action</Th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((row) => (
              <tr key={row.ticket.id} className="hover:bg-surface-muted/40">
                <Td>
                  <p className="font-semibold text-foreground">{row.ticket.ticketNumber}</p>
                  <p className="mt-0.5 text-xs text-foreground-muted">{row.ticket.subject}</p>
                </Td>
                <Td><p className="font-medium text-foreground">{row.userName}</p><p className="text-xs text-foreground-muted">{row.userEmail}</p></Td>
                <Td><span className="inline-flex rounded-pill bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-foreground">{row.ticket.status.replaceAll("_", " ")}</span></Td>
                <Td className="text-foreground-muted">{row.assignedName ?? "Unassigned"}</Td>
                <Td className="whitespace-nowrap text-foreground-muted">{formatDateTime(row.ticket.updatedAt)}</Td>
                <Td className="text-right"><ButtonLink href={`/admin/support/${row.ticket.id}`} variant="outline" size="sm">Open</ButtonLink></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : <EmptyState title="No support tickets" description="Customer support requests will appear here." />}
    </div>
  );
}
