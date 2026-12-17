import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { pages } from "@/db/schema";
import { buildMetadata } from "@/lib/seo";
import { renderMarkdown } from "@/lib/markdown";
import { formatDate } from "@/lib/utils";
import { Reveal } from "@/components/ui/reveal";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

async function getPublishedPage(slug: string) {
  const db = await getDb();
  const rows = await db.select().from(pages).where(eq(pages.slug, slug)).limit(1);
  const page = rows[0];
  if (!page || page.status !== "published") return null;
  return page;
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const page = await getPublishedPage(slug);
  if (!page)
    return buildMetadata({
      title: "Page not found",
      description: "This page is not available.",
      path: `/legal/${slug}`,
      noIndex: true,
    });
  return buildMetadata({
    title: page.seoTitle || page.title,
    description: page.seoDescription || `${page.title} — Sacred Destination`,
    path: `/legal/${page.slug}`,
  });
}

export default async function LegalPage({ params }: PageProps) {
  const { slug } = await params;
  const page = await getPublishedPage(slug);
  if (!page) notFound();
  const html = renderMarkdown(page.content);

  return (
    <div className="page-shell py-10 md:py-16">
      <Reveal>
      <article className="mx-auto max-w-3xl min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground-subtle">Sacred Destination</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">{page.title}</h1>
        <p className="mt-3 text-sm text-foreground-muted">Last updated {formatDate(page.updatedAt)}</p>
        <div className="prose-editorial mt-8 border-t border-border pt-8" dangerouslySetInnerHTML={{ __html: html }} />
      </article>
      </Reveal>
    </div>
  );
}
