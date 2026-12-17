import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Download, FileText, Info, Send, StickyNote, Upload, UserRound } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { BookingStatusBadge } from "@/components/customer/booking-status-badge";
import { Flash, Panel, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/currency";
import {
  BOOKING_SOURCE_LABELS,
  BOOKING_STATUS_LABELS,
  PERMISSIONS,
  QUOTATION_STATUS_LABELS,
  allowedNextStatuses,
  hasPermission,
} from "@/lib/permissions";
import { addDaysISO, formatDate, formatDateTime, todayISO } from "@/lib/utils";
import {
  addBookingNoteFormAction,
  assignBookingFormAction,
  sendQuotationFormAction,
  updateBookingStatusFormAction,
  uploadBookingDocumentFormAction,
} from "@/server/actions/admin-booking-actions";
import { getAdminBookingDetail, listStaff } from "@/server/repositories/admin-repository";
import { getCurrencySettings } from "@/server/services/settings-service";

export const dynamic = "force-dynamic";

const QUOTE_STATUS_BADGE: Record<string, "neutral" | "primary" | "success" | "warning" | "danger"> = {
  draft: "neutral",
  sent: "primary",
  accepted: "success",
  declined: "warning",
  superseded: "neutral",
};

const DOC_KINDS: Array<{ value: string; label: string }> = [
  { value: "other", label: "Other document" },
  { value: "confirmed_trip", label: "Confirmed trip details" },
  { value: "traveller_info", label: "Traveller information" },
  { value: "ticket", label: "Ticket / voucher" },
  { value: "quotation", label: "Quotation document" },
];

function formatBytes(size: number): string {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function AdminBookingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requirePermission(PERMISSIONS.BOOKINGS_VIEW, `/admin/bookings/${id}`);
  const detail = await getAdminBookingDetail(id);
  if (!detail) notFound();

  const [staff, settings] = await Promise.all([listStaff(), getCurrencySettings()]);
  const { booking } = detail;
  const snapshot = booking.snapshot;
  const canManage = hasPermission(user.permissions, PERMISSIONS.BOOKINGS_MANAGE);
  const canAssign = hasPermission(user.permissions, PERMISSIONS.BOOKINGS_ASSIGN);
  const canQuote = hasPermission(user.permissions, PERMISSIONS.QUOTATIONS_MANAGE);
  const currency = booking.currency;
  const money = (amount: string | number) => formatMoney(amount, currency, settings);
  const travellersTotal = booking.adults + booking.children + booking.infants;
  const nextStatuses = allowedNextStatuses(booking.status).filter((status) => status !== "quotation_sent");
  const canSendQuote = canQuote && ["draft", "pending_review", "under_review", "quotation_sent", "awaiting_customer_response"].includes(booking.status);
  const estimatedValidUntil = addDaysISO(todayISO(), 7);
  const baseLineItems = Array.isArray(snapshot.lineItems) ? snapshot.lineItems : [];

  return (
    <div>
      <Link href="/admin/bookings" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All bookings
      </Link>

      <header className="mt-5 flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-semibold text-foreground-muted">Booking {booking.reference}</span>
            <BookingStatusBadge status={booking.status} />
            <Badge variant={booking.source === "manual" ? "info" : "neutral"}>{BOOKING_SOURCE_LABELS[booking.source]}</Badge>
            {booking.isCustomQuote ? <Badge variant="accent">Custom quote</Badge> : null}
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            {detail.packageName ?? "Custom trip"} <span className="font-medium text-foreground-muted">· {detail.destinationName ?? "Destination to be confirmed"}</span>
          </h1>
          <p className="mt-2 text-sm text-foreground-muted">
            Requested {formatDateTime(booking.createdAt)} · Last updated {formatDateTime(booking.updatedAt)} · Assigned to {detail.assignedName ?? "nobody yet"}
          </p>
        </div>
        <div className="shrink-0 rounded-card border border-border bg-surface px-5 py-4 text-right shadow-card">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-foreground-muted">Latest quotation / estimate</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-foreground tabular-nums">{money(detail.quotes[0]?.quote.total ?? booking.total)}</p>
          <p className="mt-0.5 text-xs text-foreground-muted">{detail.quotes[0] ? `Quotation v${detail.quotes[0].quote.version} · ${QUOTATION_STATUS_LABELS[detail.quotes[0].quote.status]}` : "From booking snapshot"}</p>
        </div>
      </header>

      <div className="mt-6">
        <Flash searchParams={sp} />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Trip details">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Travel dates</dt>
                <dd className="mt-1 text-sm text-foreground">
                  {booking.dateFlexible ? "Flexible — to be agreed" : booking.departureDate && booking.returnDate ? `${formatDate(booking.departureDate)} – ${formatDate(booking.returnDate)}` : "Not set"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Travellers</dt>
                <dd className="mt-1 text-sm text-foreground">
                  {booking.adults} adult{booking.adults === 1 ? "" : "s"}{booking.children ? `, ${booking.children} child${booking.children === 1 ? "" : "ren"}` : ""}{booking.infants ? `, ${booking.infants} infant${booking.infants === 1 ? "" : "s"}` : ""} <span className="text-foreground-muted">({travellersTotal} total)</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Destination</dt>
                <dd className="mt-1 text-sm text-foreground">
                  {detail.destinationSlug && detail.destinationName ? (
                    <Link href={`/destinations/${detail.destinationSlug}`} target="_blank" className="text-primary underline-offset-4 hover:underline">{detail.destinationName} ↗</Link>
                  ) : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Package</dt>
                <dd className="mt-1 text-sm text-foreground">
                  {detail.packageSlug && detail.packageName ? (
                    <Link href={`/plan?package=${encodeURIComponent(detail.packageSlug)}`} target="_blank" className="text-primary underline-offset-4 hover:underline">{detail.packageName} ↗</Link>
                  ) : booking.isCustomQuote ? "Custom trip — quoted by hand" : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Emergency contact</dt>
                <dd className="mt-1 text-sm text-foreground">
                  {booking.emergencyContactName ? `${booking.emergencyContactName}${booking.emergencyContactPhone ? ` · ${booking.emergencyContactPhone}` : ""}` : "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Lead traveller</dt>
                <dd className="mt-1 text-sm text-foreground">{booking.leadName}</dd>
              </div>
            </dl>

            {booking.specialRequests ? (
              <div className="mt-5 rounded-field border border-border bg-background px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Special requests</p>
                <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-foreground">{booking.specialRequests}</p>
              </div>
            ) : null}

            {detail.travellers.length ? (
              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Traveller list</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {detail.travellers.map((traveller) => (
                    <li key={traveller.id}>
                      <Badge variant={traveller.isLead ? "primary" : "neutral"}>{traveller.label}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Panel>

          <Panel title="Original estimate snapshot" description="Kept unchanged from the moment the request or manual booking was created. New quotations recalculate from live prices.">
            {baseLineItems.length ? (
              <div className="overflow-x-auto rounded-card border border-border">
                <table className="w-full min-w-[520px] border-collapse text-sm">
                  <thead className="border-b border-border bg-surface-muted/60">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Line</th>
                      <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Qty</th>
                      <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Unit</th>
                      <th scope="col" className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-muted">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {baseLineItems.map((item) => (
                      <tr key={item.key}>
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-foreground">{item.label}</p>
                          {item.description ? <p className="text-xs text-foreground-muted">{item.description}</p> : null}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-foreground-muted">{item.quantity}</td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-foreground-muted">{money(item.unitAmount)}</td>
                        <td className="px-4 py-2.5 text-right font-medium tabular-nums text-foreground">{money(item.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-border bg-surface-muted/40">
                    <tr>
                      <td colSpan={3} className="px-4 py-2.5 text-right text-sm font-semibold text-foreground">Snapshot total</td>
                      <td className="px-4 py-2.5 text-right text-sm font-bold tabular-nums text-foreground">{money(booking.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-foreground-muted">
                This is a custom trip, so there are no preset line items. Estimate at request time: <strong className="font-semibold text-foreground">{money(booking.total)}</strong>. When you send the quotation, add custom line items in the adjustments box below.
              </p>
            )}
            <p className="mt-3 text-xs leading-relaxed text-foreground-muted">
              Quoted in {currency} · base currency {snapshot.baseCurrency ?? booking.baseCurrency} · exchange rate {snapshot.exchangeRate ?? booking.exchangeRate} · calculated {snapshot.calculatedAt ? formatDateTime(snapshot.calculatedAt) : formatDateTime(booking.createdAt)}.
            </p>
          </Panel>

          <Panel title="Quotations" description={`${detail.quotes.length} quotation${detail.quotes.length === 1 ? "" : "s"} recorded. Sending a new one supersedes the previous sent quotation.`}>
            {detail.quotes.length ? (
              <div className="space-y-4">
                {detail.quotes.map(({ quote, createdByName }) => (
                  <article key={quote.id} className="rounded-card border border-border bg-background">
                    <div className="flex flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-foreground">Quotation v{quote.version}</p>
                        <Badge variant={QUOTE_STATUS_BADGE[quote.status] ?? "neutral"}>{QUOTATION_STATUS_LABELS[quote.status] ?? quote.status}</Badge>
                      </div>
                      <p className="text-xs text-foreground-muted">
                        {quote.sentAt ? `Sent ${formatDateTime(quote.sentAt)}` : `Created ${formatDateTime(quote.createdAt)}`}
                        {quote.validUntil ? ` · Valid until ${formatDate(quote.validUntil)}` : ""} · by {createdByName ?? "staff"}
                      </p>
                    </div>
                    <div className="px-4 py-3">
                      <ul className="space-y-1.5">
                        {(quote.lineItems ?? []).map((item) => (
                          <li key={item.key} className="flex items-start justify-between gap-4 text-sm">
                            <span className="text-foreground">
                              {item.label}
                              {item.quantity !== 1 ? <span className="text-foreground-muted"> × {item.quantity}</span> : null}
                              {item.kind === "adjustment" ? <Badge variant="accent" className="ml-2">Adjustment</Badge> : null}
                            </span>
                            <span className="shrink-0 font-medium tabular-nums text-foreground">{formatMoney(item.amount, quote.currency, settings)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-sm font-bold text-foreground">
                        <span>Total</span>
                        <span className="tabular-nums">{formatMoney(quote.total, quote.currency, settings)}</span>
                      </div>
                      {quote.notes ? <p className="mt-3 whitespace-pre-line rounded-field bg-surface-muted px-3 py-2 text-xs leading-relaxed text-foreground-muted">{quote.notes}</p> : null}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="rounded-field border border-dashed border-border-strong px-4 py-4 text-sm text-foreground-muted">
                No quotation has been sent yet. Review the request, then prepare the first quotation below.
              </p>
            )}

            {canSendQuote ? (
              <form action={sendQuotationFormAction} className="mt-6 space-y-5 rounded-card border border-border bg-background p-4 sm:p-5">
                <input type="hidden" name="bookingId" value={booking.id} />
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Send className="size-4 text-primary" aria-hidden="true" /> Send a quotation</h3>
                  <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                    Starts from the original estimate lines and adds the adjustments below. For a custom trip with no estimate lines, each adjustment line becomes a custom line item. The customer can accept or ask for changes; the booking is still confirmed manually afterwards.
                  </p>
                </div>
                <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_200px]">
                  <FormRow label="Adjustment / custom line items" htmlFor="quote-adjustments" hint="One per line as: Description | amount. Negative amounts are allowed, for example: Group discount | -120.">
                    <Textarea id="quote-adjustments" name="adjustments" rows={4} placeholder={"Private airport transfer | 45\nCustom guide for 3 days | 240"} />
                  </FormRow>
                  <div className="space-y-5">
                    <FormRow label="Valid until (optional)" htmlFor="quote-valid-until" hint="Defaults to no expiry if left empty.">
                      <DatePicker id="quote-valid-until" name="validUntil" min={todayISO()} defaultValue={estimatedValidUntil} />
                    </FormRow>
                  </div>
                </div>
                <FormRow label="Notes to the customer (optional)" htmlFor="quote-notes" hint="Shown with the quotation in the customer dashboard. Keep internal remarks in internal notes instead.">
                  <Textarea id="quote-notes" name="notes" rows={3} placeholder="Flights are not included. We can hold rooms for 48 hours once you accept." />
                </FormRow>
                <Button type="submit"><Send className="size-4" aria-hidden="true" /> Send quotation to customer</Button>
              </form>
            ) : canQuote ? (
              <Alert variant="info" className="mt-5">
                Quotations can be sent while a booking is in Draft, Pending Review, Under Review, Quotation Sent or Awaiting Customer Response. This booking is {BOOKING_STATUS_LABELS[booking.status]}.
              </Alert>
            ) : null}
          </Panel>

          <Panel title="Documents" description="Confirmed trip details, traveller sheets and tickets. Only documents marked visible appear in the customer dashboard and downloads.">
            {detail.docs.length ? (
              <ul className="divide-y divide-border">
                {detail.docs.map(({ doc, uploaderName }) => (
                  <li key={doc.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-field bg-surface-muted text-foreground-muted"><FileText className="size-4" aria-hidden="true" /></span>
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium text-foreground">{doc.name}</p>
                        <p className="mt-0.5 text-xs text-foreground-muted">
                          {DOC_KINDS.find((kind) => kind.value === doc.kind)?.label ?? doc.kind} · {formatDateTime(doc.createdAt)} · {uploaderName ?? "staff"}
                          {doc.size ? ` · ${formatBytes(doc.size)}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant={doc.visibleToCustomer ? "success" : "neutral"}>{doc.visibleToCustomer ? "Shared with customer" : "Internal only"}</Badge>
                      <a href={doc.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-pill border border-border-strong bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-muted">
                        <Download className="size-3.5" aria-hidden="true" /> Open
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-foreground-muted">No documents uploaded yet.</p>
            )}

            {canManage ? (
              <form action={uploadBookingDocumentFormAction} className="mt-5 space-y-5 rounded-card border border-border bg-background p-4 sm:p-5">
                <input type="hidden" name="bookingId" value={booking.id} />
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Upload className="size-4 text-primary" aria-hidden="true" /> Upload a document</h3>
                  <p className="mt-1 text-xs leading-relaxed text-foreground-muted">PDF or image, maximum 10 MB. Files upload to Vercel Blob in production, or local development storage when no Blob token is set.</p>
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormRow label="File" htmlFor="doc-file" required>
                    <Input id="doc-file" name="file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required />
                  </FormRow>
                  <FormRow label="Document type" htmlFor="doc-kind">
                    <SelectField
                      id="doc-kind"
                      name="kind"
                      defaultValue="confirmed_trip"
                      options={DOC_KINDS.map((kind) => ({ value: kind.value, label: kind.label }))}
                    />
                  </FormRow>
                </div>
                <FormRow label="Display name (optional)" htmlFor="doc-name" hint="Defaults to the uploaded file name.">
                  <Input id="doc-name" name="name" placeholder="Final itinerary and hotel list" />
                </FormRow>
                <label className="flex items-center gap-2.5 text-sm text-foreground">
                  <input type="checkbox" name="visibleToCustomer" defaultChecked className="size-4 accent-[var(--color-primary)]" /> Visible to the customer in their dashboard
                </label>
                <Button type="submit" variant="outline"><Upload className="size-4" aria-hidden="true" /> Upload document</Button>
              </form>
            ) : null}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Status & workflow">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-field bg-surface-muted px-3.5 py-2.5">
                <span className="text-xs font-medium text-foreground-muted">Current status</span>
                <BookingStatusBadge status={booking.status} />
              </div>
              {canManage && nextStatuses.length ? (
                <form action={updateBookingStatusFormAction} className="space-y-4">
                  <input type="hidden" name="bookingId" value={booking.id} />
                  <FormRow label="Move to" htmlFor="next-status" hint="The customer is notified in-app and by email when an email provider is configured.">
                    <SelectField
                      id="next-status"
                      name="toStatus"
                      defaultValue={nextStatuses[0]}
                      options={nextStatuses.map((status) => ({ value: status, label: BOOKING_STATUS_LABELS[status] }))}
                    />
                  </FormRow>
                  <FormRow label="Note for the customer (optional)" htmlFor="status-note">
                    <Textarea id="status-note" name="note" rows={3} placeholder="Your trip is confirmed. Your specialist will send the final documents next." />
                  </FormRow>
                  <Button type="submit" className="w-full">Update status</Button>
                </form>
              ) : (
                <p className="text-sm leading-relaxed text-foreground-muted">
                  {nextStatuses.length === 0 && ["completed", "cancelled", "rejected"].includes(booking.status)
                    ? "This booking is closed. No further status changes are possible."
                    : "No manual status changes are available in this state."}
                </p>
              )}
              {booking.status === "under_review" || booking.status === "quotation_sent" || booking.status === "awaiting_customer_response" ? (
                <p className="rounded-field border border-border bg-background px-3.5 py-3 text-xs leading-relaxed text-foreground-muted">
                  <Info className="mr-1 inline size-3.5 text-primary" aria-hidden="true" />
                  When the customer accepts a quotation, the booking moves to Awaiting Customer Response. Review the acceptance and move it to Confirmed manually.
                </p>
              ) : null}
            </div>
          </Panel>

          {canAssign ? (
            <Panel title="Assignment">
              <form action={assignBookingFormAction} className="space-y-4">
                <input type="hidden" name="bookingId" value={booking.id} />
                <FormRow label="Assigned specialist" htmlFor="assign-staff">
                  <SelectField
                    id="assign-staff"
                    name="staffId"
                    defaultValue={booking.assignedTo ?? ""}
                    options={[
                      { value: "", label: "Unassigned" },
                      ...staff.map((member) => ({ value: member.id, label: `${member.fullName} · ${member.email}` })),
                    ]}
                  />
                </FormRow>
                <Button type="submit" variant="outline" className="w-full">Save assignment</Button>
              </form>
            </Panel>
          ) : null}

          <Panel title="Customer">
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-primary"><UserRound className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground">{booking.leadName}</p>
                  <p className="break-all text-xs text-foreground-muted">{booking.leadEmail}</p>
                  <p className="text-xs text-foreground-muted">{booking.leadPhone} · {booking.country}</p>
                </div>
              </div>
              <dl className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-foreground-muted">Account</dt>
                  <dd className="text-xs font-medium text-foreground">
                    {booking.userId ? (
                      hasPermission(user.permissions, PERMISSIONS.USERS_VIEW) ? (
                        <Link href={`/admin/users/${booking.userId}`} className="text-primary underline-offset-4 hover:underline">View account <ArrowUpRight className="inline size-3" aria-hidden="true" /></Link>
                      ) : (
                        (detail.customerName ?? "Registered customer")
                      )
                    ) : (
                      "Guest — no account linked"
                    )}
                  </dd>
                </div>
                {booking.userId ? (
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-xs text-foreground-muted">Account email</dt>
                    <dd className="break-all text-xs font-medium text-foreground">{detail.customerEmail ?? "—"}</dd>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-xs text-foreground-muted">Source</dt>
                  <dd className="text-xs font-medium text-foreground">{BOOKING_SOURCE_LABELS[booking.source]}</dd>
                </div>
              </dl>
            </div>
          </Panel>

          <Panel title="Internal notes" description="Only staff can see these notes.">
            {detail.notes.length ? (
              <ul className="space-y-3.5">
                {detail.notes.map(({ note, authorName }) => (
                  <li key={note.id} className="rounded-field border border-border bg-background px-3.5 py-3">
                    <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{note.body}</p>
                    <p className="mt-1.5 text-xs text-foreground-muted">{authorName ?? "Staff"} · {formatDateTime(note.createdAt)}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-foreground-muted">No internal notes yet.</p>
            )}
            {canManage ? (
              <form action={addBookingNoteFormAction} className="mt-4 space-y-3">
                <input type="hidden" name="bookingId" value={booking.id} />
                <FormRow label="Add a note" htmlFor="internal-note">
                  <Textarea id="internal-note" name="body" rows={3} placeholder="Supplier hold confirmed until Friday. Traveller prefers vegetarian meals." required />
                </FormRow>
                <Button type="submit" variant="outline" className="w-full"><StickyNote className="size-4" aria-hidden="true" /> Add internal note</Button>
              </form>
            ) : null}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
