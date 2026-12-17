import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/customer/page-header";
import { RatingStars } from "@/components/public/rating-stars";
import { ReviewForm } from "@/components/customer/review-form";
import { requireUser } from "@/lib/auth/session";
import { REVIEW_STATUS_LABELS } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { getCustomerReviews, getEligibleReviewBookings } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

function statusVariant(status: string): "success" | "warning" | "danger" {
  if (status === "approved") return "success";
  if (status === "rejected") return "danger";
  return "warning";
}

export default async function ReviewsPage() {
  const user = await requireUser("/dashboard/reviews");
  const [reviews, eligible] = await Promise.all([getCustomerReviews(user.id), getEligibleReviewBookings(user.id)]);

  return (
    <div>
      <PageHeader
        eyebrow="Reviews"
        title="Share your travel stories"
        description="Reviews can be submitted once a trip is marked completed. Our team reads every review before it appears publicly."
      />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="write-review">
            <h2 id="write-review" className="text-xl font-semibold tracking-tight text-foreground">Write a review</h2>
            {eligible.length ? (
              <div className="mt-4 rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
                <p className="mb-5 text-sm leading-relaxed text-foreground-muted">
                  You have {eligible.length} completed {eligible.length === 1 ? "trip" : "trips"} awaiting a review. Tell future
                  travellers what the journey was really like.
                </p>
                <ReviewForm
                  bookings={eligible.map((row) => ({
                    id: row.booking.id,
                    reference: row.booking.reference,
                    packageName: row.packageName,
                    destinationName: row.destinationName,
                  }))}
                />
              </div>
            ) : (
              <div className="mt-4 rounded-card border border-dashed border-border-strong bg-surface/60 px-5 py-6">
                <p className="text-sm font-medium text-foreground">No trips are eligible for review right now</p>
                <p className="mt-1 max-w-xl text-sm leading-relaxed text-foreground-muted">
                  Once one of your trips is marked Completed, it will appear here so you can share your experience. Each
                  completed trip can be reviewed once.
                </p>
              </div>
            )}
          </section>

          <section aria-labelledby="your-reviews">
            <h2 id="your-reviews" className="text-xl font-semibold tracking-tight text-foreground">Your reviews</h2>
            {reviews.length ? (
              <div className="mt-4 space-y-4">
                {reviews.map(({ review, packageName, packageSlug, destinationName }) => (
                  <article key={review.id} className="rounded-card border border-border bg-surface p-5 shadow-card">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-foreground-muted">
                          {packageName ? (packageSlug ? <Link href={`/plan?package=${encodeURIComponent(packageSlug)}`} className="text-primary underline-offset-4 hover:underline">{packageName}</Link> : packageName) : "Custom trip"}
                          {destinationName ? ` · ${destinationName}` : ""}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold tracking-tight text-foreground">{review.title}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {review.featured && review.status === "approved" ? <Badge variant="accent">Featured</Badge> : null}
                        <Badge variant={statusVariant(review.status)}>{REVIEW_STATUS_LABELS[review.status] ?? review.status}</Badge>
                      </div>
                    </div>
                    <RatingStars rating={review.rating} className="mt-2.5" />
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground-muted">{review.body}</p>
                    <p className="mt-3 text-xs text-foreground-subtle">Submitted {formatDate(review.createdAt)}</p>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-card border border-dashed border-border-strong bg-surface/60 px-5 py-6">
                <p className="text-sm text-foreground-muted">You have not submitted any reviews yet.</p>
              </div>
            )}
          </section>
        </div>

        <aside className="rounded-card border border-border bg-surface p-5 shadow-card">
          <ul className="mt-3 space-y-3 text-sm leading-relaxed text-foreground-muted">
            <li>Only travellers with a completed trip can leave a review.</li>
            <li>Every review starts as <strong className="font-semibold text-foreground">pending moderation</strong>.</li>
            <li>Our team may approve, reject or feature a review. Only approved reviews appear on the public website.</li>
            <li>Your review is linked to the trip you took, not to private booking details.</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
