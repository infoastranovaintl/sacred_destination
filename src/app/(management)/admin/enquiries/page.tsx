import Link from "next/link";
import { Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel, TableWrap, Td, Th, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { ENQUIRY_STATUS_LABELS, PERMISSIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { listAdminEnquiries } from "@/server/repositories/admin-repository";
import { updateEnquiryFormAction } from "@/server/actions/admin-ops-actions";

export const dynamic = "force-dynamic";

const STATUSES = Object.keys(ENQUIRY_STATUS_LABELS);

export default async function AdminEnquiriesPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.ENQUIRIES_MANAGE, "/admin/enquiries");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const status = param(sp, "status") ?? "";
  const items = await listAdminEnquiries({ q, status: status || undefined });

  return (
    <div>
      <PageHeader eyebrow="Enquiries" title="Contact enquiries" description="Messages sent from the public contact form. Review, reply, and track status." />
      <Flash searchParams={sp} />

      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="q">Search</Label>
          <Input id="q" name="q" defaultValue={q} placeholder="Name, email or subject" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="status">Status</Label>
          <SelectField
            id="status"
            name="status"
            defaultValue={status}
            options={[
              { value: "", label: "All statuses" },
              ...STATUSES.map((s) => ({ value: s, label: ENQUIRY_STATUS_LABELS[s] })),
            ]}
          />
        </div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>

      {items.length ? (
        <TableWrap>
          <thead className="border-b border-border bg-surface-muted/60">
            <tr>
              <Th>From</Th><Th>Subject</Th><Th>Destination</Th><Th>Status</Th><Th>Received</Th><Th className="text-right">Action</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map((row) => (
              <tr key={row.enquiry.id} className="hover:bg-surface-muted/40">
                <Td>
                  <Link href={`/admin/enquiries/${row.enquiry.id}`} className="font-medium text-foreground hover:text-primary">{row.enquiry.name}</Link>
                  <p className="text-xs text-foreground-muted">{row.enquiry.email}</p>
                </Td>
                <Td>
                  <Link href={`/admin/enquiries/${row.enquiry.id}`} className="font-medium text-foreground hover:text-primary">{row.enquiry.subject}</Link>
                  <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-foreground-muted">{row.enquiry.message}</p>
                </Td>
                <Td className="text-foreground-muted">{row.destinationName ?? "—"}</Td>
                <Td><span className="inline-flex rounded-pill bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-foreground">{row.enquiry.status.replaceAll("_", " ")}</span></Td>
                <Td className="whitespace-nowrap text-foreground-muted">{formatDateTime(row.enquiry.createdAt)}</Td>
                <Td className="text-right">
                  <div className="inline-flex items-center gap-2">
                    <ButtonLink href={`/admin/enquiries/${row.enquiry.id}`} variant="secondary" size="sm">Open</ButtonLink>
                    <form action={updateEnquiryFormAction}>
                      <input type="hidden" name="id" value={row.enquiry.id} />
                      <input type="hidden" name="status" value={row.enquiry.status === "closed" ? "new" : "closed"} />
                      <Button type="submit" variant="outline" size="sm">{row.enquiry.status === "closed" ? "Reopen" : "Close"}</Button>
                    </form>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : (
        <EmptyState title="No enquiries found" description="New contact form messages will appear here." />
      )}
    </div>
  );
}
