import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, TableWrap, Td, Th, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { listAdminReviews } from "@/server/repositories/admin-repository";
import { moderateReviewFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.REVIEWS_MODERATE, "/admin/reviews");
  const sp = await searchParams;
  const status = param(sp, "status") ?? "";
  const items = await listAdminReviews(status || undefined);

  return (
    <div>
      <PageHeader eyebrow="Reviews" title="Review moderation" description="Approve or hide customer reviews before they appear publicly." />
      <Flash searchParams={sp} />
      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-[220px_auto] md:items-end">
        <div className="space-y-1.5"><Label htmlFor="status">Status</Label><SelectField id="status" name="status" defaultValue={status} options={[{ value: "", label: "All statuses" }, ...["pending", "approved", "rejected"].map((s) => ({ value: s, label: s }))]} /></div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>

      {items.length ? (
        <TableWrap>
          <thead className="border-b border-border bg-surface-muted/60"><tr><Th>Reviewer</Th><Th>Review</Th><Th>Rating</Th><Th>Status</Th><Th>Date</Th><Th className="text-right">Action</Th></tr></thead>
          <tbody className="divide-y divide-border">
            {items.map((row) => (
              <tr key={row.review.id} className="hover:bg-surface-muted/40">
                <Td><p className="font-medium text-foreground">{row.userName}</p><p className="text-xs text-foreground-muted">{row.packageName ?? row.destinationName ?? row.bookingReference ?? "—"}</p></Td>
                <Td><p className="font-medium text-foreground">{row.review.title ?? "Review"}</p><p className="mt-0.5 line-clamp-2 max-w-md text-xs text-foreground-muted">{row.review.body}</p></Td>
                <Td className="tabular-nums">{row.review.rating}/5</Td>
                <Td><span className="inline-flex rounded-pill bg-surface-muted px-2.5 py-1 text-xs font-medium capitalize text-foreground">{row.review.status}</span></Td>
                <Td className="whitespace-nowrap text-foreground-muted">{formatDate(row.review.createdAt)}</Td>
                <Td className="text-right">
                  <div className="flex justify-end gap-2">
                    {row.review.status !== "approved" ? (
                      <form action={moderateReviewFormAction} className="flex items-center gap-2">
                        <input type="hidden" name="reviewId" value={row.review.id} />
                        <input type="hidden" name="decision" value="approved" />
                        <label className="flex items-center gap-1.5 text-xs text-foreground-muted">
                          <input type="checkbox" name="featured" className="size-3.5 accent-[var(--color-primary)]" /> Feature
                        </label>
                        <Button type="submit" size="sm" variant="outline">Approve</Button>
                      </form>
                    ) : null}
                    {row.review.status !== "rejected" ? (
                      <form action={moderateReviewFormAction}>
                        <input type="hidden" name="reviewId" value={row.review.id} />
                        <input type="hidden" name="decision" value="rejected" />
                        <Button type="submit" size="sm" variant="ghost">Reject</Button>
                      </form>
                    ) : null}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : <EmptyState title="No reviews found" description="Customer reviews will appear here for moderation." />}
    </div>
  );
}
