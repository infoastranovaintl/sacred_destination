import { notFound } from "next/navigation";
import { BlogPostForm } from "@/components/admin/blog-post-form";
import { PageHeader } from "@/components/customer/page-header";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getAdminBlogPost, listBlogCategoriesWithCount, listMediaOptions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission(PERMISSIONS.BLOG_MANAGE, "/admin/blog");
  const { id } = await params;
  const [data, categories, mediaOptions] = await Promise.all([getAdminBlogPost(id), listBlogCategoriesWithCount(), listMediaOptions()]);
  if (!data) notFound();
  return (
    <div>
      <PageHeader eyebrow="Travel journal" title="Edit blog post" description={data.post.title} />
      <BlogPostForm post={data.post} tags={data.tags} categories={categories.map((c) => ({ id: c.category.id, name: c.category.name }))} mediaOptions={mediaOptions} />
    </div>
  );
}
