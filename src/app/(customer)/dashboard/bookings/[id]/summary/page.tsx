import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { PrintButton } from "@/components/customer/print-button";
import { requireUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/currency";
import { BOOKING_STATUS_LABELS, QUOTATION_STATUS_LABELS } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { getCustomerBookingDetail } from "@/server/repositories/customer-repository";
import { getCurrencySettings } from "@/server/services/settings-service";
import type { BookingStatus } from "@/types/booking";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function BookingSummaryPage({ params }: PageProps) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/bookings/${id}/summary`);
  const [detail, currency] = await Promise.all([getCustomerBookingDetail(user.id, id), getCurrencySettings()]);
  if (!detail) notFound();

  const { booking, packageName, destinationName, destinationCountry, travellers, selectedOptions, quotes } = detail;
  const latestQuote = quotes[0] ?? null;
  const lineItems = latestQuote ? latestQuote.lineItems : booking.snapshot.lineItems;
  const currencyCode = latestQuote?.currency ?? booking.currency;
  const subtotal = latestQuote?.subtotal ?? booking.subtotal;
  const total = latestQuote?.total ?? booking.total;
  const isCustom = booking.isCustomQuote || !booking.packageId;
  const title = isCustom ? (packageName ?? "Custom trip") : (packageName ?? "Trip");
  const statusLabel = BOOKING_STATUS_LABELS[booking.status as BookingStatus] ?? booking.status;
  const dateText = booking.dateFlexible
    ? "Flexible dates"
    : booking.departureDate && booking.returnDate
      ? `${formatDate(booking.departureDate)} – ${formatDate(booking.returnDate)}`
      : "Dates to be confirmed";

  return (
    <div>
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/dashboard/bookings/${booking.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to booking
        </Link>
        <div className="flex flex-wrap gap-2">
          <PrintButton />
          <ButtonLink href="/dashboard/documents" variant="ghost">All documents</ButtonLink>
        </div>
      </div>

      <article className="mx-auto max-w-4xl rounded-panel border border-border bg-surface p-6 shadow-card sm:p-10 print:border-0 print:p-0 print:shadow-none">
        <header className="flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-start">
          <div>
            <Logo />
            <p className="mt-3 text-sm text-foreground-muted">Booking summary · prepared for {booking.leadName}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-medium text-foreground-muted">Booking reference</p>
            <p className="mt-0.5 text-2xl font-bold tracking-wide text-foreground">{booking.reference}</p>
            <p className="mt-1 text-sm text-foreground-muted">Status: <strong className="font-semibold text-foreground">{statusLabel}</strong></p>
          </div>
        </header>

        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Trip</h2>
            <p className="mt-2 text-xl font-semibold tracking-tight text-foreground">{title}</p>
            <p className="mt-1 text-sm text-foreground-muted">{destinationName ? `${destinationName}${destinationCountry ? `, ${destinationCountry}` : ""}` : "Destination to be confirmed"}</p>
            <p className="mt-1 text-sm text-foreground-muted">{dateText}</p>
            <p className="mt-1 text-sm text-foreground-muted">
              {booking.adults} adult{booking.adults === 1 ? "" : "s"}
              {booking.children ? `, ${booking.children} child${booking.children === 1 ? "" : "ren"}` : ""}
              {booking.infants ? `, ${booking.infants} infant${booking.infants === 1 ? "" : "s"}` : ""}
            </p>
          </div>
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Lead traveller</h2>
            <p className="mt-2 text-sm font-semibold text-foreground">{booking.leadName}</p>
            <p className="mt-1 break-words text-sm text-foreground-muted">{booking.leadEmail}</p>
            <p className="mt-1 text-sm text-foreground-muted">{booking.leadPhone}</p>
            <p className="mt-1 text-sm text-foreground-muted">{booking.country}</p>
          </div>
        </section>

        {travellers.length ? (
          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Travellers</h2>
            <ul className="mt-2 flex flex-wrap gap-2">
              {travellers.map((traveller) => (
                <li key={traveller.id} className="rounded-pill border border-border px-3 py-1.5 text-sm text-foreground">{traveller.label}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {selectedOptions.length ? (
          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Selected options</h2>
            <ul className="mt-2 divide-y divide-border rounded-card border border-border">
              {selectedOptions.map((option) => (
                <li key={option.id} className="flex items-start justify-between gap-4 px-4 py-2.5 text-sm">
                  <span className="text-foreground">{option.optionName}</span>
                  <span className="shrink-0 text-foreground-muted">{option.quantity} × {formatMoney(option.unitPrice, option.currency as "USD" | "NPR", currency)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="mt-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-foreground">{latestQuote ? `Quotation v${latestQuote.version}` : "Request estimate"}</h2>
            {latestQuote ? <p className="text-xs text-foreground-muted">{QUOTATION_STATUS_LABELS[latestQuote.status] ?? latestQuote.status}</p> : <p className="text-xs text-foreground-muted">Estimate only — not a confirmed price</p>}
          </div>
          {lineItems.length ? (
            <table className="mt-3 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-foreground-muted">
                  <th scope="col" className="pb-2 font-medium">Item</th>
                  <th scope="col" className="pb-2 text-center font-medium">Qty</th>
                  <th scope="col" className="pb-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((item) => (
                  <tr key={item.key} className="border-b border-border">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-foreground">{item.label}</p>
                      {item.description ? <p className="mt-0.5 text-xs text-foreground-muted">{item.description}</p> : null}
                    </td>
                    <td className="py-3 text-center tabular-nums text-foreground-muted">{item.quantity}</td>
                    <td className="py-3 text-right tabular-nums text-foreground">{formatMoney(item.amount, currencyCode, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-3 rounded-card border border-dashed border-border-strong px-4 py-4 text-sm text-foreground-muted">
              This is a custom trip, so pricing is prepared by hand. Your specialist will send a detailed quotation for review.
            </p>
          )}
          <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
            {subtotal && Number(subtotal) > 0 ? (
              <div className="flex justify-between text-foreground-muted">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(subtotal, currencyCode, currency)}</span>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-4 pt-1">
              <span className="text-base font-semibold text-foreground">Total</span>
              <span className="text-xl font-bold tracking-tight tabular-nums text-foreground">{formatMoney(total, currencyCode, currency)}</span>
            </div>
          </div>
          {latestQuote?.notes ? <p className="mt-3 whitespace-pre-line rounded-field bg-surface-muted px-4 py-3 text-sm leading-relaxed text-foreground-muted">{latestQuote.notes}</p> : null}
        </section>

        {booking.specialRequests ? (
          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-foreground-muted">Special requests</h2>
            <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">{booking.specialRequests}</p>
          </section>
        ) : null}

        <footer className="mt-8 border-t border-border pt-5 text-xs leading-relaxed text-foreground-muted">
          <p>
            This summary is for planning reference and is not a payment receipt or proof of confirmation. Sacred Destination
            confirms bookings manually after the quotation is accepted. No payment is collected online.
          </p>
          <p className="mt-1.5">Generated on {formatDate(new Date())} · Booking {booking.reference} · {statusLabel}</p>
        </footer>
      </article>
    </div>
  );
}
