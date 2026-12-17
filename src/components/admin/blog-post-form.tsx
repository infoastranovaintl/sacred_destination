import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Panel } from "@/components/admin/ui";
import { deleteBlogPostFormAction, saveBlogPostFormAction } from "@/server/actions/admin-content-actions";

type MediaOption = { id: string; url: string; altText: string | null; title: string | null };
type CategoryOption = { id: string; name: string };
type Post = {
  id: string; title: string; slug: string; excerpt: string; content: string; status: string; featured: boolean;
  categoryId: string | null; coverMediaId: string | null; seoTitle: string | null; seoDescription: string | null;
};

export function BlogPostForm({ post, tags = [], categories, mediaOptions }: { post?: Post; tags?: string[]; categories: CategoryOption[]; mediaOptions: MediaOption[] }) {
  return (
    <Panel title={post ? "Edit post" : "Post details"} description="Create or update a travel journal post.">
      <form action={saveBlogPostFormAction} className="space-y-5">
        {post ? <input type="hidden" name="id" value={post.id} /> : null}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="title">Title</Label><Input id="title" name="title" defaultValue={post?.title ?? ""} required /></div>
          <div className="space-y-1.5"><Label htmlFor="slug">Slug</Label><Input id="slug" name="slug" defaultValue={post?.slug ?? ""} placeholder="auto-from-title" /></div>
          <div className="space-y-1.5"><Label htmlFor="categoryId">Category</Label>
            <SelectField
              id="categoryId"
              name="categoryId"
              defaultValue={post?.categoryId ?? ""}
              options={[
                { value: "", label: "No category" },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
            />
          </div>
          <div className="space-y-1.5"><Label htmlFor="status">Status</Label>
            <SelectField
              id="status"
              name="status"
              defaultValue={post?.status ?? "draft"}
              options={[
                { value: "draft", label: "Draft" },
                { value: "published", label: "Published" },
                { value: "archived", label: "Archived" },
              ]}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2"><Label htmlFor="excerpt">Excerpt</Label><Textarea id="excerpt" name="excerpt" rows={3} defaultValue={post?.excerpt ?? ""} required /></div>
          <div className="space-y-1.5 md:col-span-2"><Label htmlFor="content">Content</Label><Textarea id="content" name="content" rows={14} defaultValue={post?.content ?? ""} required className="font-mono text-xs" /></div>
          <div className="space-y-1.5"><Label htmlFor="coverMediaId">Cover image</Label>
            <SelectField
              id="coverMediaId"
              name="coverMediaId"
              defaultValue={post?.coverMediaId ?? ""}
              options={[
                { value: "", label: "No cover image" },
                ...mediaOptions.map((m) => ({ value: m.id, label: m.title || m.altText || m.url })),
              ]}
            />
          </div>
          <div className="space-y-1.5"><Label htmlFor="tags">Tags (comma separated)</Label><Input id="tags" name="tags" defaultValue={tags.join(", ")} /></div>
          <div className="space-y-1.5"><Label htmlFor="seoTitle">SEO title</Label><Input id="seoTitle" name="seoTitle" defaultValue={post?.seoTitle ?? ""} /></div>
          <div className="space-y-1.5"><Label htmlFor="seoDescription">SEO description</Label><Input id="seoDescription" name="seoDescription" defaultValue={post?.seoDescription ?? ""} /></div>
        </div>
        <label className="flex items-center gap-2 text-sm text-foreground"><input type="checkbox" name="featured" defaultChecked={post?.featured ?? false} className="size-4 accent-[var(--color-primary)]" /> Featured post</label>
        <div className="flex flex-wrap gap-3">
          <Button type="submit">{post ? "Save post" : "Create post"}</Button>
        </div>
      </form>
      {post ? (
        <form action={deleteBlogPostFormAction} className="mt-4 border-t border-border pt-4">
          <input type="hidden" name="id" value={post.id} />
          <Button type="submit" variant="ghost">Delete post</Button>
        </form>
      ) : null}
    </Panel>
  );
}
