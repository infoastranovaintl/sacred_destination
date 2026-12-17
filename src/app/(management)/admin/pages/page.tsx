import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel, TableWrap, Td, Th } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { listAdminPages } from "@/server/repositories/admin-repository";
import { savePageFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminPagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.PAGES_MANAGE, "/admin/pages");
  const sp = await searchParams;
  const items = await listAdminPages();
  return (
    <div>
      <PageHeader eyebrow="Pages" title="CMS pages" description="Manage static pages like About and legal content." />
      <Flash searchParams={sp} />
      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)] xl:items-start">
        <Panel title="Create page" description="Add a new CMS page.">
          <form action={savePageFormAction} className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" name="title" required /></div>
            <div className="space-y-1.5"><Label htmlFor="slug">Slug</Label><Input id="slug" name="slug" required placeholder="about-us" /></div>
            <div className="space-y-1.5"><Label htmlFor="status">Status</Label><SelectField id="status" name="status" defaultValue="draft" options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }]} /></div>
            <div className="space-y-1.5"><Label htmlFor="content">Content (HTML/Markdown)</Label><Textarea id="content" name="content" required rows={8} placeholder="Write the page content…" /></div>
            <Button type="submit">Create page</Button>
          </form>
        </Panel>
        <Panel title="All pages" description={`${items.length} page(s)`}>
          {items.length ? (
            <TableWrap>
              <thead className="border-b border-border bg-surface-muted/60"><tr><Th>Title</Th><Th>Slug</Th><Th>Status</Th><Th>Updated</Th><Th className="text-right">Action</Th></tr></thead>
              <tbody className="divide-y divide-border">
                {items.map((row) => (
                  <tr key={row.page.id} className="hover:bg-surface-muted/40">
                    <Td className="font-medium text-foreground">{row.page.title}</Td>
                    <Td className="text-foreground-muted">/{row.page.slug}</Td>
                    <Td className="capitalize text-foreground-muted">{row.page.status}</Td>
                    <Td className="whitespace-nowrap text-foreground-muted">{formatDate(row.page.updatedAt)}</Td>
                    <Td className="text-right"><ButtonLink href={`/admin/pages/${row.page.id}`} variant="outline" size="sm">Edit</ButtonLink></Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ) : <EmptyState title="No pages yet" description="Create your first CMS page." />}
        </Panel>
      </div>
    </div>
  );
}
