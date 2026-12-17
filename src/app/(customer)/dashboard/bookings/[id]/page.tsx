import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  Info,
  MapPin,
  Printer,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { AppImage } from "@/components/ui/app-image";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { QuoteBreakdown } from "@/components/booking/quote-breakdown";
import { BookingStatusBadge } from "@/components/customer/booking-status-badge";
import { QuotationResponsePanel } from "@/components/customer/quotation-response-panel";
import { requireUser } from "@/lib/auth/session";
import { formatMoney } from "@/lib/currency";
import { BOOKING_STATUS_LABELS, QUOTATION_STATUS_LABELS } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getCustomerBookingDetail } from "@/server/repositories/customer-repository";
import { getCurrencySettings } from "@/server/services/settings-service";
import type { BookingStatus } from "@/types/booking";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string | string[] }>;
};

function formatBytes(size: number): string {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function quotationBadgeVariant(status: string): "primary" | "success" | "warning" | "neutral" {
  if (status === "sent") return "primary";
  if (status === "accepted") return "success";
  if (status === "declined") return "warning";
  return "neutral";
}

export default async function CustomerBookingDetailPage({ params, searchParams }: PageProps) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/bookings/${id}`);
  const sp = await searchParams;
  const [detail, currency] = await Promise.all([getCustomerBookingDetail(user.id, id), getCurrencySettings()]);
  if (!detail) notFound();

  const { booking, packageName, destinationName, destinationCountry, packageCoverUrl, packageCoverAlt, travellers, selectedOptions, history, docs, quotes, specialistName } = detail;
  const created = sp.created === "1";
  const isCustom = booking.isCustomQuote || !booking.packageId;
  const title = isCustom ? (packageName ?? "Custom trip") : (packageName ?? "Trip");
  const destinationLabel = destinationName ? `${destinationName}${destinationCountry ? `, ${destinationCountry}` : ""}` : "Destination to be confirmed";
  const latestQuote = quotes[0] ?? null;
  const actionableQuote = quotes.find((quote) => quote.status === "sent") ?? null;
  const canRespond = Boolean(actionableQuote) && ["quotation_sent", "awaiting_customer_response"].includes(booking.status);
  const snapshot = booking.snapshot;
  const dateText = booking.dateFlexible
    ? "Flexible dates — our team will propose options"
    : booking.departureDate && booking.returnDate
      ? `${formatDate(booking.departureDate)} – ${formatDate(booking.returnDate)}`
      : "Dates to be confirmed";
  const travellersText = `${booking.adults} adult${booking.adults === 1 ? "" : "s"}${booking.children ? `, ${booking.children} child${booking.children === 1 ? "" : "ren"}` : ""}${booking.infants ? `, ${booking.infants} infant${booking.infants === 1 ? "" : "s"}` : ""}`;
  const confirmedStatuses: BookingStatus[] = ["confirmed", "in_preparation", "completed"];
  const showConfirmedNotice = confirmedStatuses.includes(booking.status) && latestQuote?.status === "accepted";

  return (
    <div>
      <Link href="/dashboard/bookings" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All trips
      </Link>

      <header className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-medium text-foreground-muted">Booking {booking.reference}</span>
            <BookingStatusBadge status={booking.status} />
            {booking.source === "manual" ? <Badge variant="neutral">Created by our team</Badge> : null}
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-[2.1rem]">{title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground-muted">
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" /> {destinationLabel}</span>
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden="true" /> {dateText}</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <ButtonLink href={`/dashboard/bookings/${booking.id}/summary`} variant="outline">
            <Printer className="size-4" aria-hidden="true" /> Printable summary
          </ButtonLink>
          <ButtonLink href="/dashboard/support" variant="ghost">Get support</ButtonLink>
        </div>
      </header>

      <div className="mt-6 space-y-4">
        {created ? (
          <Alert variant="success" title="Your booking request has been received">
            Reference <strong>{booking.reference}</strong> is now pending review by our travel team. We will prepare a
            quotation and notify you here when it is ready. No payment has been taken and this is not yet a confirmed
            booking.
          </Alert>
        ) : null}
        {showConfirmedNotice ? (
          <Alert variant="success" title="Your trip is confirmed">
            Our team has confirmed your booking. Current status: {BOOKING_STATUS_LABELS[booking.status]}. Any travel
            documents and updates will appear on this page.
          </Alert>
        ) : null}
      </div>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.75fr)]">
        <div className="min-w-0 space-y-8">
          {/* Trip overview */}
          <section className="overflow-hidden rounded-panel border border-border bg-surface shadow-card">
            {packageCoverUrl ? (
              <div className="relative h-44 w-full bg-surface-muted sm:h-56">
                <AppImage src={packageCoverUrl} alt={packageCoverAlt ?? title} fill priority sizes="(min-width: 1024px) 800px, 100vw" className="object-cover" />
              </div>
            ) : null}
            <div className="p-5 sm:p-6">
              <h2 className="text-lg font-semibold tracking-tight text-foreground">Trip details</h2>
              <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Destination</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{destinationLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Trip</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{isCustom ? "Custom trip designed with our team" : title}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Travel dates</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{dateText}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Travellers</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{travellersText}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Lead traveller</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{booking.leadName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Contact</dt>
                  <dd className="mt-0.5 break-words font-medium text-foreground">{booking.leadEmail} · {booking.leadPhone}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Country of residence</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{booking.country}</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-foreground-muted">Requested on</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{formatDate(booking.createdAt)}</dd>
                </div>
              </dl>

              {selectedOptions.length ? (
                <div className="mt-6 border-t border-border pt-5">
                  <p className="text-xs font-medium text-foreground-muted">Selected options</p>
                  <ul className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {selectedOptions.map((option) => (
                      <li key={option.id} className="flex items-start justify-between gap-3 rounded-field bg-surface-muted px-3.5 py-2.5 text-sm">
                        <span className="font-medium text-foreground">{option.optionName}</span>
                        <span className="shrink-0 text-xs text-foreground-muted">{option.quantity} × {formatMoney(option.unitPrice, option.currency as "USD" | "NPR", currency)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {booking.specialRequests ? (
                <div className="mt-5 border-t border-border pt-5">
                  <p className="text-xs font-medium text-foreground-muted">Special requests</p>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">{booking.specialRequests}</p>
                </div>
              ) : null}

              {travellers.length ? (
                <div className="mt-5 border-t border-border pt-5">
                  <p className="text-xs font-medium text-foreground-muted">Travellers on this request</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {travellers.map((traveller) => (
                      <span key={traveller.id} className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground">
                        <Users className="size-3.5 text-foreground-muted" aria-hidden="true" /> {traveller.label}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </section>

          {/* Quotation */}
          <section aria-labelledby="quotation-heading" className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="quotation-heading" className="text-lg font-semibold tracking-tight text-foreground">
                  {latestQuote ? `Quotation v${latestQuote.version}` : "Quotation"}
                </h2>
                <p className="mt-1 text-sm text-foreground-muted">
                  {latestQuote
                    ? `Prepared by our travel team${latestQuote.sentAt ? ` · sent ${formatDate(latestQuote.sentAt)}` : ""}${latestQuote.validUntil ? ` · valid until ${formatDate(latestQuote.validUntil)}` : ""}`
                    : "Our team reviews every booking request before preparing a quotation."}
                </p>
              </div>
              {latestQuote ? (
                <div className="text-right">
                  <Badge variant={quotationBadgeVariant(latestQuote.status)}>{QUOTATION_STATUS_LABELS[latestQuote.status] ?? latestQuote.status}</Badge>
                  <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{formatMoney(latestQuote.total, latestQuote.currency, currency)}</p>
                </div>
              ) : null}
            </div>

            {latestQuote ? (
              <>
                <ul className="mt-5 space-y-3 border-t border-border pt-5">
                  {latestQuote.lineItems.map((item) => (
                    <li key={item.key} className="flex items-start justify-between gap-4 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-foreground">{item.label}</p>
                        {item.description ? (
                          <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
                            {item.description}{item.quantity > 1 ? ` · ${item.quantity} × ${formatMoney(item.unitAmount, latestQuote.currency, currency)}` : ""}
                          </p>
                        ) : null}
                      </div>
                      <p className="shrink-0 font-medium tabular-nums text-foreground">{formatMoney(item.amount, latestQuote.currency, currency)}</p>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
                  <span className="font-semibold text-foreground">Quotation total</span>
                  <span className="text-xl font-bold tracking-tight tabular-nums text-foreground">{formatMoney(latestQuote.total, latestQuote.currency, currency)}</span>
                </div>
                {latestQuote.notes ? (
                  <div className="mt-4 rounded-field bg-surface-muted px-4 py-3">
                    <p className="text-xs font-medium text-foreground-muted">Notes from your specialist</p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-foreground">{latestQuote.notes}</p>
                  </div>
                ) : null}

                <div className="mt-5 border-t border-border pt-5">
                  {canRespond && actionableQuote ? (
                    <>
                      <h3 className="mb-3 text-sm font-semibold text-foreground">Your response</h3>
                      <QuotationResponsePanel quotationId={actionableQuote.id} quotationVersion={actionableQuote.version} />
                    </>
                  ) : latestQuote.status === "accepted" ? (
                    <Alert variant={confirmedStatuses.includes(booking.status) ? "success" : "info"}>
                      You accepted quotation v{latestQuote.version}. Our team will confirm your booking manually — your
                      booking status will update here and in your notifications.
                    </Alert>
                  ) : latestQuote.status === "declined" ? (
                    <Alert variant="info">
                      You asked for changes to quotation v{latestQuote.version}. A specialist will review your request and
                      send an updated quotation.
                    </Alert>
                  ) : latestQuote.status === "superseded" ? (
                    <Alert variant="info">A newer quotation has replaced this version. The latest quotation is shown above.</Alert>
                  ) : (
                    <Alert variant="info">This quotation is not awaiting a response right now.</Alert>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-5 rounded-card border border-dashed border-border-strong bg-surface-muted/50 px-5 py-6">
                <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Info className="size-4 text-primary" aria-hidden="true" /> Your request is in the queue for review
                </p>
                <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
                  {isCustom
                    ? "Custom trips are quoted by hand. A travel specialist will review your dates, travellers and ideas, then send a detailed quotation here. You will also receive a notification."
                    : "A travel specialist will check availability, dates and your selected options, then send a detailed quotation here. You will receive a notification when it is ready."}
                </p>
              </div>
            )}
          </section>

          {/* Original estimate */}
          <details className="group rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-foreground">
              <span className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
                Original estimate from your request
              </span>
              <span className="text-xs font-medium text-primary group-open:hidden">Show breakdown</span>
              <span className="hidden text-xs font-medium text-primary group-open:inline">Hide breakdown</span>
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
              This snapshot is preserved exactly as it was when you submitted the request. Exchange rate used: 1 {booking.baseCurrency} = {Number(booking.exchangeRate).toLocaleString("en-US", { maximumFractionDigits: 4 })} {booking.baseCurrency === "USD" ? "NPR" : "USD"}.
              Any later change to our configured rate does not change this record.
            </p>
            <div className="mt-4 border-t border-border pt-4">
              <QuoteBreakdown pricing={snapshot} settings={currency} />
            </div>
          </details>
        </div>

        {/* Sidebar */}
        <aside className="space-y-5">
          <section aria-labelledby="timeline-heading" className="rounded-card border border-border bg-surface p-5 shadow-card">
            <h2 id="timeline-heading" className="text-base font-semibold text-foreground">Booking timeline</h2>
            <ol className="mt-4 space-y-0">
              {history.map((entry, index) => {
                const toLabel = BOOKING_STATUS_LABELS[entry.history.toStatus as BookingStatus] ?? entry.history.toStatus;
                const isLast = index === history.length - 1;
                return (
                  <li key={entry.history.id} className="relative flex gap-3 pb-5 last:pb-0">
                    {!isLast ? <span className="absolute left-[7px] top-5 h-[calc(100%-1.25rem)] w-px bg-border" aria-hidden="true" /> : null}
                    <span className={`relative z-10 mt-1.5 size-3.5 shrink-0 rounded-pill border-2 border-surface ${index === 0 ? "bg-primary" : "bg-border-strong"}`} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">{toLabel}</p>
                      {entry.history.note ? <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">{entry.history.note}</p> : null}
                      <p className="mt-1 text-[11px] text-foreground-subtle">
                        {formatDateTime(entry.history.createdAt)}
                        {entry.changedByName ? ` · ${entry.changedByName === user.fullName ? "You" : entry.changedByName}` : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-labelledby="documents-heading" className="rounded-card border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 id="documents-heading" className="text-base font-semibold text-foreground">Documents</h2>
              <Link href="/dashboard/documents" className="text-xs font-medium text-primary underline-offset-4 hover:underline">All documents</Link>
            </div>
            {docs.length ? (
              <ul className="mt-4 space-y-2.5">
                {docs.map((doc) => (
                  <li key={doc.id} className="flex items-start justify-between gap-3 rounded-field bg-surface-muted px-3.5 py-3">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <FileText className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">{doc.name}</p>
                        <p className="mt-0.5 text-[11px] text-foreground-muted">
                          {doc.kind.replace(/_/g, " ")} · {formatDate(doc.createdAt)}{doc.size ? ` · ${formatBytes(doc.size)}` : ""}
                        </p>
                      </div>
                    </div>
                    <a href={doc.url} target="_blank" rel="noopener noreferrer" aria-label={`Download ${doc.name}`} className="inline-flex size-8 shrink-0 items-center justify-center rounded-pill bg-surface text-foreground-muted transition-colors hover:bg-primary hover:text-primary-foreground">
                      <Download className="size-4" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
                No documents yet. Confirmed trip details, tickets and other files from our team will appear here.
              </p>
            )}
          </section>

          <section className="rounded-card border border-border bg-surface p-5 shadow-card">
            <p className="flex items-center gap-2 text-base font-semibold text-foreground">
              <CheckCircle2 className="size-4 text-accent" aria-hidden="true" /> Your travel specialist
            </p>
            {specialistName ? (
              <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
                <strong className="font-semibold text-foreground">{specialistName}</strong> is looking after this request.
                Send a message if anything changes or you have a question.
              </p>
            ) : (
              <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
                Our travel team is looking after this request. Send a message if anything changes or you have a question.
              </p>
            )}
            <ButtonLink href="/dashboard/support" variant="outline" size="sm" className="mt-3 w-full">Contact support</ButtonLink>
          </section>
        </aside>
      </div>
    </div>
  );
}
