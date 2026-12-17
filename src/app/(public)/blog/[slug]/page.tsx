import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, UserRound } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Reveal, RevealItem, RevealStagger } from "@/components/ui/reveal";
import { buildMetadata, JsonLd } from "@/lib/seo";
import { formatDate } from "@/lib/utils";
import { renderMarkdown } from "@/lib/markdown";
import { getBlogPostBySlug, getPublishedBlogPosts } from "@/server/repositories/content-repository";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const detail = await getBlogPostBySlug(slug);
  if (!detail)
    return buildMetadata({
      title: "Story not found",
      description: "This article is not available.",
      path: `/blog/${slug}`,
      noIndex: true,
    });
  return buildMetadata({
    title: detail.post.seoTitle || detail.post.title,
    description: detail.post.seoDescription || detail.post.excerpt,
    path: `/blog/${detail.post.slug}`,
    image: detail.coverUrl,
    type: "article",
  });
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const detail = await getBlogPostBySlug(slug);
  if (!detail) notFound();
  const { post, coverUrl, coverAlt, categoryName, categorySlug, authorName, tags } = detail;
  const category = categoryName && categorySlug ? { name: categoryName, slug: categorySlug } : null;
  const html = renderMarkdown(post.content);
  const more = await getPublishedBlogPosts({ limit: 4 });
  const related = more.items.filter((item) => item.id !== post.id).slice(0, 3);

  const publishedIso = post.publishedAt ? new Date(post.publishedAt).toISOString() : undefined;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: coverUrl,
    datePublished: publishedIso,
    author: { "@type": "Person", name: authorName ?? "Sacred Destination" },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <article className="bg-background">
        <div className="page-shell pb-10 pt-6 md:pb-14 md:pt-8">
          <Reveal>
            <Link
              href="/blog"
              className="group inline-flex w-fit items-center gap-2.5 rounded-pill border border-border bg-surface px-3.5 py-2 text-sm font-medium text-foreground-muted shadow-card transition-all duration-200 hover:-translate-x-0.5 hover:border-border-strong hover:bg-surface-muted hover:text-foreground"
            >
              <span className="flex size-7 items-center justify-center rounded-pill bg-surface-muted text-foreground transition-colors group-hover:bg-primary-soft group-hover:text-primary">
                <ArrowLeft className="size-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" />
              </span>
              <span>Back to journal</span>
            </Link>
          </Reveal>

          <header className="mx-auto mt-8 max-w-3xl">
            <Reveal delay={0.03}>
              <div className="flex flex-wrap items-center gap-3">
                {category ? (
                  <Link href={`/blog?category=${category.slug}`} className="inline-block">
                    <Badge>{category.name}</Badge>
                  </Link>
                ) : null}
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="size-4" aria-hidden="true" />
                    <time dateTime={publishedIso}>{formatDate(post.publishedAt)}</time>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <UserRound className="size-4" aria-hidden="true" />
                    {authorName ?? "Sacred Destination"}
                  </span>
                </p>
              </div>

              <h1 className="mt-5 text-balance text-3xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-4xl lg:text-6xl">
                {post.title}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-foreground-muted sm:text-lg">{post.excerpt}</p>
            </Reveal>
          </header>

          <Reveal className="mx-auto mt-8 max-w-5xl" delay={0.06}>
            <div className="relative aspect-[16/9] overflow-hidden rounded-[1.5rem] bg-surface-muted shadow-card sm:aspect-[16/8]">
              <AppImage
                src={coverUrl}
                alt={coverAlt ?? post.title}
                fill
                priority
                sizes="(min-width: 1280px) 1200px, 100vw"
                className="object-cover"
              />
            </div>
          </Reveal>

          <Reveal className="mx-auto mt-10 max-w-3xl" delay={0.08}>
            <div className="prose-editorial" dangerouslySetInnerHTML={{ __html: html }} />
          </Reveal>

          {tags.length ? (
            <Reveal className="mx-auto mt-10 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-6">
                <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-foreground-subtle">Tags</span>
                {tags.map((tag) => (
                  <span
                    key={tag.slug}
                    className="rounded-pill border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground-muted"
                  >
                    {tag.name}
                  </span>
                ))}
              </div>
            </Reveal>
          ) : null}

          <Reveal className="mx-auto mt-12 max-w-3xl">
            <div className="rounded-panel border border-border bg-surface p-6 shadow-card sm:p-8">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground-subtle">Plan with us</p>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Turn this idea into a journey
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-foreground-muted sm:text-base">
                Tell us where you want to go and we’ll shape a clear, personal plan — with a transparent estimate and no
                online payment.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href="/plan">
                  Plan your trip <ArrowRight className="size-4" aria-hidden="true" />
                </ButtonLink>
                <ButtonLink href="/contact" variant="outline">
                  Talk to us
                </ButtonLink>
              </div>
            </div>
          </Reveal>
        </div>
      </article>

      {related.length ? (
        <section className="border-t border-border bg-surface py-16 md:py-24">
          <div className="page-shell">
            <Reveal>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight text-foreground">More from the journal</h2>
                  <p className="mt-2 text-sm leading-relaxed text-foreground-muted">A few more stories worth reading next.</p>
                </div>
                <ButtonLink href="/blog" variant="outline" className="hidden sm:inline-flex">
                  All stories
                </ButtonLink>
              </div>
            </Reveal>

            <RevealStagger className="mt-8 grid gap-8 md:grid-cols-3">
              {related.map((item) => (
                <RevealItem key={item.id}>
                  <article className="group flex flex-col">
                    <Link
                      href={`/blog/${item.slug}`}
                      className="relative block aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-surface-muted"
                    >
                      <AppImage
                        src={item.coverUrl}
                        alt={item.coverAlt}
                        fill
                        sizes="(min-width: 768px) 32vw, 94vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                      />
                    </Link>
                    <p className="mt-4 flex items-center gap-2 text-xs font-medium text-foreground-muted">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      {formatDate(item.publishedAt)}
                    </p>
                    <h3 className="mt-2 text-lg font-semibold leading-snug tracking-tight text-foreground">
                      <Link href={`/blog/${item.slug}`} className="transition-colors hover:text-primary">
                        {item.title}
                      </Link>
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground-muted">{item.excerpt}</p>
                  </article>
                </RevealItem>
              ))}
            </RevealStagger>
          </div>
        </section>
      ) : null}
    </>
  );
}
