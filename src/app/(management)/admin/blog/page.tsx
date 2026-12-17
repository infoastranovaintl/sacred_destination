import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, TableWrap, Td, Th, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { listAdminBlogPosts } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminBlogPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.BLOG_MANAGE, "/admin/blog");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const status = param(sp, "status") ?? "";
  const items = await listAdminBlogPosts({ q, status: status || undefined });
  return (
    <div>
      <PageHeader eyebrow="Travel journal" title="Blog posts" description="Write and manage travel journal posts." actions={<ButtonLink href="/admin/blog/new"><Plus className="size-4" aria-hidden="true" /> New post</ButtonLink>} />
      <Flash searchParams={sp} />
      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-[minmax(0,1fr)_200px_auto] md:items-end">
        <div className="space-y-1.5"><Label htmlFor="q">Search</Label><Input id="q" name="q" defaultValue={q} placeholder="Title or slug" /></div>
        <div className="space-y-1.5"><Label htmlFor="status">Status</Label><SelectField id="status" name="status" defaultValue={status} options={[{ value: "", label: "All statuses" }, ...["draft", "published", "archived"].map((s) => ({ value: s, label: s }))]} /></div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>
      {items.length ? (
        <TableWrap>
          <thead className="border-b border-border bg-surface-muted/60"><tr><Th>Title</Th><Th>Category</Th><Th>Status</Th><Th>Updated</Th><Th className="text-right">Action</Th></tr></thead>
          <tbody className="divide-y divide-border">
            {items.map((row) => (
              <tr key={row.post.id} className="hover:bg-surface-muted/40">
                <Td><p className="font-medium text-foreground">{row.post.title}</p><p className="text-xs text-foreground-muted">/{row.post.slug}</p></Td>
                <Td className="text-foreground-muted">{row.categoryName ?? "—"}</Td>
                <Td className="capitalize text-foreground-muted">{row.post.status}</Td>
                <Td className="whitespace-nowrap text-foreground-muted">{formatDate(row.post.updatedAt)}</Td>
                <Td className="text-right"><ButtonLink href={`/admin/blog/${row.post.id}`} variant="outline" size="sm">Edit</ButtonLink></Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : <EmptyState title="No blog posts yet" description="Create your first travel journal post." action={<ButtonLink href="/admin/blog/new">New post</ButtonLink>} />}
    </div>
  );
}
