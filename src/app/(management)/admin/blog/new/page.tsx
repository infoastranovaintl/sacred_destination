import { BlogPostForm } from "@/components/admin/blog-post-form";
import { PageHeader } from "@/components/customer/page-header";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listBlogCategoriesWithCount, listMediaOptions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function NewBlogPostPage() {
  await requirePermission(PERMISSIONS.BLOG_MANAGE, "/admin/blog/new");
  const [categories, mediaOptions] = await Promise.all([listBlogCategoriesWithCount(), listMediaOptions()]);
  return (
    <div>
      <PageHeader eyebrow="Travel journal" title="New blog post" description="Create a new journal post." />
      <BlogPostForm categories={categories.map((c) => ({ id: c.category.id, name: c.category.name }))} mediaOptions={mediaOptions} />
    </div>
  );
}
