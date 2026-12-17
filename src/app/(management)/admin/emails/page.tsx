import { PageHeader } from "@/components/customer/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Flash, TableWrap, Td, Th, pageNumber, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { listEmailDeliveries } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminEmailsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.AUDIT_VIEW, "/admin/emails");
  const sp = await searchParams;
  const page = pageNumber(sp);
  const result = await listEmailDeliveries({ page });

  return (
    <div>
      <PageHeader eyebrow="Email log" title="Email delivery log" description="Track outbound emails sent by the system." />
      <Flash searchParams={sp} />
      {result.items.length ? (
        <>
          <TableWrap>
            <thead className="border-b border-border bg-surface-muted/60"><tr><Th>When</Th><Th>To</Th><Th>Subject</Th><Th>Template</Th><Th>Status</Th></tr></thead>
            <tbody className="divide-y divide-border">
              {result.items.map((item) => (
                <tr key={item.id} className="hover:bg-surface-muted/40">
                  <Td className="whitespace-nowrap text-foreground-muted">{formatDateTime(item.createdAt)}</Td>
                  <Td className="text-foreground-muted">{item.toEmail}</Td>
                  <Td className="font-medium text-foreground">{item.subject}</Td>
                  <Td className="text-foreground-muted">{item.template}</Td>
                  <Td><span className="inline-flex rounded-pill bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-foreground">{item.status}</span></Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination currentPage={result.page} totalPages={result.totalPages} basePath="/admin/emails" searchParams={{}} className="mt-6" />
        </>
      ) : <EmptyState title="No emails logged" description="Sent emails will appear here." />}
    </div>
  );
}
