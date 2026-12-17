import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getAdminPage } from "@/server/repositories/admin-repository";
import { deletePageFormAction, savePageFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminPageDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.PAGES_MANAGE, "/admin/pages");
  const { id } = await params;
  const sp = await searchParams;
  const page = await getAdminPage(id);
  if (!page) notFound();
  return (
    <div>
      <div className="mb-4"><Link href="/admin/pages" className="inline-flex items-center gap-2 text-sm font-medium text-foreground-muted hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> Back to pages</Link></div>
      <PageHeader eyebrow="CMS page" title={page.title} description={`/${page.slug}`} />
      <Flash searchParams={sp} />
      <Panel title="Edit page" description="Update content and publish settings.">
        <form action={savePageFormAction} className="space-y-4">
          <input type="hidden" name="id" value={page.id} />
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={page.title} required /></div>
            <div className="space-y-1.5"><Label htmlFor="slug">Slug</Label><Input id="slug" name="slug" defaultValue={page.slug} required /></div>
            <div className="space-y-1.5"><Label htmlFor="status">Status</Label><SelectField id="status" name="status" defaultValue={page.status} options={[{ value: "draft", label: "Draft" }, { value: "published", label: "Published" }, { value: "archived", label: "Archived" }]} /></div>
            <div className="space-y-1.5"><Label htmlFor="seoTitle">SEO title</Label><Input id="seoTitle" name="seoTitle" defaultValue={page.seoTitle ?? ""} /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="seoDescription">SEO description</Label><Textarea id="seoDescription" name="seoDescription" defaultValue={page.seoDescription ?? ""} rows={2} /></div>
          <div className="space-y-1.5"><Label htmlFor="content">Content (HTML/Markdown)</Label><Textarea id="content" name="content" defaultValue={page.content ?? ""} rows={14} className="font-mono text-xs" /></div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit">Save page</Button>
          </div>
        </form>
        <form action={deletePageFormAction} className="mt-4 border-t border-border pt-4">
          <input type="hidden" name="id" value={page.id} />
          <Button type="submit" variant="ghost">Delete page</Button>
        </form>
      </Panel>
    </div>
  );
}
