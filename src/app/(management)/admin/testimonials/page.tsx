import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel, TableWrap, Td, Th } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listAdminTestimonials } from "@/server/repositories/admin-repository";
import { deleteTestimonialFormAction, saveTestimonialFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminTestimonialsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.TESTIMONIALS_MANAGE, "/admin/testimonials");
  const sp = await searchParams;
  const items = await listAdminTestimonials();
  return (
    <div>
      <PageHeader eyebrow="Testimonials" title="Testimonials" description="Manage customer quotes shown on the website." />
      <Flash searchParams={sp} />
      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)] xl:items-start">
        <Panel title="Add testimonial" description="Create a new testimonial.">
          <form action={saveTestimonialFormAction} className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="customerName">Author name</Label><Input id="customerName" name="customerName" required /></div>
            <div className="space-y-1.5"><Label htmlFor="location">Location / title</Label><Input id="location" name="location" /></div>
            <div className="space-y-1.5"><Label htmlFor="quote">Quote</Label><Textarea id="quote" name="quote" rows={4} required /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="rating">Rating</Label><Input id="rating" name="rating" type="number" min="1" max="5" defaultValue="5" /></div>
              <div className="space-y-1.5"><Label htmlFor="published">Published</Label><SelectField id="published" name="published" defaultValue="true" options={[{ value: "true", label: "Published" }, { value: "false", label: "Draft" }]} /></div>
            </div>
            <Button type="submit">Save testimonial</Button>
          </form>
        </Panel>

        <Panel title="All testimonials" description={`${items.length} item(s)`}>
          {items.length ? (
            <TableWrap>
              <thead className="border-b border-border bg-surface-muted/60"><tr><Th>Author</Th><Th>Quote</Th><Th>Status</Th><Th className="text-right">Action</Th></tr></thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/40">
                    <Td><p className="font-medium text-foreground">{item.customerName}</p><p className="text-xs text-foreground-muted">{item.location ?? "—"}</p></Td>
                    <Td className="max-w-md"><p className="line-clamp-2 text-foreground-muted">{item.quote}</p></Td>
                    <Td className="capitalize text-foreground-muted">{item.published ? "published" : "draft"}</Td>
                    <Td className="text-right"><form action={deleteTestimonialFormAction}><input type="hidden" name="id" value={item.id} /><Button type="submit" size="sm" variant="ghost">Delete</Button></form></Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ) : <EmptyState title="No testimonials yet" description="Add testimonials to build trust on the website." />}
        </Panel>
      </div>
    </div>
  );
}
