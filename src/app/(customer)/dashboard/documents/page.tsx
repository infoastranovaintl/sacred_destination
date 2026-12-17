import { Download, FileText, Printer } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { dateSummary } from "@/components/customer/booking-card";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/utils";
import { getCustomerBookings, getCustomerDocuments } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

function formatBytes(size: number): string {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function DocumentsPage() {
  const user = await requireUser("/dashboard/documents");
  const [bookingRows, documents] = await Promise.all([getCustomerBookings(user.id), getCustomerDocuments(user.id)]);

  return (
    <div>
      <PageHeader
        eyebrow="Documents"
        title="Trip summaries and travel documents"
        description="Printable booking summaries for every request, plus files shared with you by our travel team. Only documents marked visible to you appear here."
      />

      {bookingRows.length === 0 && documents.length === 0 ? (
        <EmptyState
          title="No documents yet"
          description="When you send a trip request, its summary appears here. Quotations are shown inside each booking, and confirmed trip documents will be added by our team."
          action={<ButtonLink href="/plan">Plan your trip</ButtonLink>}
        />
      ) : (
        <div className="space-y-10">
          <section aria-labelledby="summary-documents">
            <h2 id="summary-documents" className="text-xl font-semibold tracking-tight text-foreground">Booking summaries</h2>
            <p className="mt-1 text-sm text-foreground-muted">A clean printable record of each request or trip, including the latest quotation.</p>
            {bookingRows.length ? (
              <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-surface">
                {bookingRows.map(({ booking, packageName, destinationName }) => (
                  <li key={booking.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-primary-soft text-primary">
                        <FileText className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {packageName ?? "Custom trip"} <span className="font-normal text-foreground-muted">· {booking.reference}</span>
                        </p>
                        <p className="mt-0.5 text-xs text-foreground-muted">
                          {destinationName ?? "Destination to be confirmed"} · {dateSummary(booking)} · summary updated {formatDate(booking.updatedAt)}
                        </p>
                      </div>
                    </div>
                    <ButtonLink href={`/dashboard/bookings/${booking.id}/summary`} variant="outline" size="sm" className="shrink-0">
                      <Printer className="size-3.5" aria-hidden="true" /> Open summary
                    </ButtonLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-card border border-dashed border-border-strong px-5 py-4 text-sm text-foreground-muted">
                Summaries appear after your first trip request.
              </p>
            )}
          </section>

          <section aria-labelledby="shared-documents">
            <h2 id="shared-documents" className="text-xl font-semibold tracking-tight text-foreground">Documents from our team</h2>
            <p className="mt-1 text-sm text-foreground-muted">Confirmed trip details, traveller information sheets and other files your specialist has shared.</p>
            {documents.length ? (
              <ul className="mt-4 divide-y divide-border rounded-card border border-border bg-surface">
                {documents.map((row) => (
                  <li key={row.document.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-field bg-surface-muted text-foreground-muted">
                        <FileText className="size-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-semibold text-foreground">{row.document.name}</p>
                        <p className="mt-0.5 text-xs text-foreground-muted">
                          {row.document.kind.replace(/_/g, " ")} · {row.bookingReference} · {formatDate(row.document.createdAt)}
                          {row.document.size ? ` · ${formatBytes(row.document.size)}` : ""}
                        </p>
                      </div>
                    </div>
                    <ButtonLink href={row.document.url} target="_blank" rel="noopener noreferrer" variant="outline" size="sm" className="shrink-0">
                      <Download className="size-3.5" aria-hidden="true" /> Open / download
                    </ButtonLink>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 rounded-card border border-dashed border-border-strong px-5 py-4 text-sm text-foreground-muted">
                No files have been shared yet. When our team uploads tickets or confirmed trip details, they will be listed here.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
