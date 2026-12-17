import Link from "next/link";
import { ArrowUpRight, CalendarDays } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { Reveal, RevealItem, RevealStagger } from "@/components/ui/reveal";
import { buildMetadata } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { getBlogCategories, getPublishedBlogPosts } from "@/server/repositories/content-repository";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Journal",
  description:
    "Practical guides, seasonal notes and stories from the Sacred Destination team across the Himalayas, Asia and Europe.",
  path: "/blog",
});

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; page?: string | string[] }>;
}) {
  const sp = await searchParams;
  const requestedCategory = first(sp.category);
  const page = Math.max(1, Number.parseInt(first(sp.page) ?? "1", 10) || 1);
  const categories = await getBlogCategories();
  const category = categories.find((item) => item.slug === requestedCategory);
  const result = await getPublishedBlogPosts({ categorySlug: category?.slug, page, perPage: 9 });

  return (
    <div className="bg-background">
      <div className="page-shell pb-16 pt-10 md:pb-24 md:pt-14">
        <Reveal>
          <div className="max-w-3xl">
            <h1 className="text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Notes from the road
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-foreground-muted sm:text-lg">
              Guides, seasonal advice and field notes from the people who plan and lead our journeys.
            </p>
          </div>
        </Reveal>

        <Reveal className="mt-8" delay={0.04}>
          <nav aria-label="Filter articles by category" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Link
              href="/blog"
              aria-current={!category ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
                !category
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
              )}
            >
              All stories
            </Link>
            {categories.map((item) => (
              <Link
                key={item.id}
                href={`/blog?category=${item.slug}`}
                aria-current={category?.id === item.id ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
                  category?.id === item.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
                )}
              >
                {item.name}
              </Link>
            ))}
          </nav>
        </Reveal>

        {result.items.length ? (
          <RevealStagger className="mt-10 grid gap-x-6 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
            {result.items.map((post, index) => (
              <RevealItem key={post.id}>
                <article className="group flex h-full flex-col">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="relative block aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-surface-muted outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    <AppImage
                      src={post.coverUrl}
                      alt={post.coverAlt}
                      fill
                      priority={index < 2}
                      sizes="(min-width: 1280px) 30vw, (min-width: 768px) 45vw, 94vw"
                      className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" aria-hidden="true" />
                    {post.category ? (
                      <span className="absolute left-4 top-4">
                        <Badge variant="onImage">{post.category.name}</Badge>
                      </span>
                    ) : null}
                  </Link>

                  <div className="flex flex-1 flex-col pt-4">
                    <p className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      <time dateTime={post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined}>
                        {formatDate(post.publishedAt)}
                      </time>
                      {post.authorName ? (
                        <>
                          <span aria-hidden="true" className="text-foreground-subtle">·</span>
                          <span>{post.authorName}</span>
                        </>
                      ) : null}
                    </p>
                    <h2 className="mt-3 text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-[1.35rem]">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="outline-none transition-colors hover:text-primary focus-visible:text-primary"
                      >
                        {post.title}
                      </Link>
                    </h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-foreground-muted">{post.excerpt}</p>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Read story
                      <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              </RevealItem>
            ))}
          </RevealStagger>
        ) : (
          <EmptyState
            className="mt-10"
            title="No stories here yet"
            description="Try another category, or browse all published articles."
            action={<ButtonLink href="/blog" variant="outline">All stories</ButtonLink>}
          />
        )}

        <Pagination
          currentPage={result.page}
          totalPages={result.totalPages}
          basePath="/blog"
          searchParams={{ category: category?.slug }}
          className="mt-12"
        />
      </div>
    </div>
  );
}
