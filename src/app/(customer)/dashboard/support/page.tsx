import Link from "next/link";
import { ArrowUpRight, LifeBuoy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { SupportTicketForm } from "@/components/customer/support-forms";
import { requireUser } from "@/lib/auth/session";
import { SUPPORT_STATUS_LABELS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { getCustomerBookings, getCustomerSupportTickets } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

const CATEGORY_LABELS: Record<string, string> = {
  booking: "Booking & quotation",
  documents: "Documents",
  trip: "Trip planning",
  account: "Account",
  general: "General",
};

function statusVariant(status: string): "primary" | "info" | "accent" | "success" | "neutral" {
  if (status === "open") return "primary";
  if (status === "in_progress") return "info";
  if (status === "waiting_customer") return "accent";
  if (status === "resolved") return "success";
  return "neutral";
}

function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? CATEGORY_LABELS.general;
}

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string | string[]; booking?: string | string[] }>;
}) {
  const user = await requireUser("/dashboard/support");
  const sp = await searchParams;
  const [tickets, bookingRows] = await Promise.all([getCustomerSupportTickets(user.id), getCustomerBookings(user.id)]);
  const bookingOptions = bookingRows.map((row) => ({
    id: row.booking.id,
    reference: row.booking.reference,
    label: `${row.packageName ?? "Custom trip"} — ${row.destinationName ?? "Destination"}`,
  }));
  const prefillSubject = typeof sp.subject === "string" ? sp.subject.slice(0, 180) : undefined;

  return (
    <div>
      <PageHeader
        eyebrow="Support"
        title="We are here to help"
        description="Ask about a booking, a quotation, documents or anything else. Every conversation stays linked to your account so nothing gets lost."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">Your support requests</h2>
          {tickets.length ? (
            <ul className="mt-4 space-y-3">
              {tickets.map(({ ticket, bookingReference }) => (
                <li key={ticket.id}>
                  <Link
                    href={`/dashboard/support/${ticket.id}`}
                    className="group flex flex-col gap-3 rounded-card border border-border bg-surface p-5 shadow-card transition-colors hover:border-border-strong sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground-muted">{ticket.ticketNumber} · {categoryLabel(ticket.category)}</p>
                      <h3 className="mt-1 text-base font-semibold leading-snug text-foreground group-hover:text-primary">{ticket.subject}</h3>
                      <p className="mt-1.5 text-xs text-foreground-muted">
                        {bookingReference ? `About booking ${bookingReference} · ` : ""}Last updated {formatDateTime(ticket.updatedAt)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={statusVariant(ticket.status)}>{SUPPORT_STATUS_LABELS[ticket.status] ?? ticket.status}</Badge>
                      <ArrowUpRight className="size-4 text-foreground-subtle transition-colors group-hover:text-primary" aria-hidden="true" />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              className="mt-4"
              icon={<LifeBuoy className="size-5" aria-hidden="true" />}
              title="No support requests yet"
              description="Use the form to start a conversation with our travel team. We reply in your support thread and send a notification."
            />
          )}
        </div>

        <section aria-labelledby="new-request" className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
          <h2 id="new-request" className="text-lg font-semibold tracking-tight text-foreground">Start a new request</h2>
          <p className="mt-1 text-sm leading-relaxed text-foreground-muted">Share as much detail as you can so we can help quickly.</p>
          <div className="mt-5">
            <SupportTicketForm bookings={bookingOptions} />
          </div>
          {prefillSubject ? <p className="mt-3 text-xs text-foreground-muted">Suggested subject: {prefillSubject}</p> : null}
        </section>
      </div>
    </div>
  );
}
