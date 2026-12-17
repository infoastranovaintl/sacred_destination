import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listAdminMedia } from "@/server/repositories/admin-repository";
import { deleteMediaFormAction, updateMediaFormAction, uploadMediaFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminMediaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.MEDIA_MANAGE, "/admin/media");
  const sp = await searchParams;
  const items = await listAdminMedia();
  return (
    <div>
      <PageHeader eyebrow="Media library" title="Media library" description="Upload and manage images used across the website." />
      <Flash searchParams={sp} />
      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)] xl:items-start">
        <Panel title="Upload media" description="Upload an image file.">
          <form action={uploadMediaFormAction} className="space-y-4">
            <div className="space-y-1.5"><Label htmlFor="file">Image file</Label><Input id="file" name="file" type="file" accept="image/*" required /></div>
            <div className="space-y-1.5"><Label htmlFor="altText">Alt text</Label><Input id="altText" name="altText" placeholder="Describe the image" /></div>
            <div className="space-y-1.5"><Label htmlFor="folder">Folder</Label><Input id="folder" name="folder" placeholder="e.g. destinations" /></div>
            <Button type="submit">Upload</Button>
          </form>
        </Panel>

        <Panel title="Library" description={`${items.length} item(s)`}>
          {items.length ? (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {items.map((item) => (
                <div key={item.id} className="overflow-hidden rounded-card border border-border bg-background">
                  <div className="aspect-[4/3] bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.url} alt={item.altText ?? ""} className="h-full w-full object-cover" loading="lazy" />
                  </div>
                  <div className="space-y-3 p-3">
                    <p className="truncate text-xs text-foreground-muted">{item.folder ?? "uncategorized"}</p>
                    <form action={updateMediaFormAction} className="space-y-2">
                      <input type="hidden" name="id" value={item.id} />
                      <Input name="altText" defaultValue={item.altText ?? ""} placeholder="Alt text" />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm" variant="secondary">Save</Button>
                      </div>
                    </form>
                    <form action={deleteMediaFormAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <Button type="submit" size="sm" variant="ghost" className="w-full">Delete</Button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState title="No media yet" description="Upload images to use them in destinations, packages, and content." />}
        </Panel>
      </div>
    </div>
  );
}
