import Link from "next/link";
import { ArrowUpRight, CalendarDays, Clock3, Luggage, MapPin, Users } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { ButtonLink } from "@/components/ui/button";
import { BookingStatusBadge } from "@/components/customer/booking-status-badge";
import { formatMoney } from "@/lib/currency";
import { formatDate } from "@/lib/utils";
import type { CustomerBookingRow } from "@/server/repositories/customer-repository";
import type { BookingStatus } from "@/types/booking";

export function dateSummary(booking: { dateFlexible: boolean; departureDate: string | null; returnDate: string | null }): string {
  if (booking.dateFlexible) return "Flexible dates";
  if (booking.departureDate && booking.returnDate) return `${formatDate(booking.departureDate)} – ${formatDate(booking.returnDate)}`;
  if (booking.departureDate) return formatDate(booking.departureDate);
  return "Dates to be confirmed";
}

export function BookingCard({ row, compact = false }: { row: CustomerBookingRow; compact?: boolean }) {
  const { booking } = row;
  const travellers = booking.adults + booking.children + booking.infants;
  const title = booking.isCustomQuote || !row.packageName ? "Custom trip" : row.packageName;
  const destination = row.destinationName ? `${row.destinationName}${row.destinationCountry ? `, ${row.destinationCountry}` : ""}` : "Destination to be confirmed";

  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-border bg-surface shadow-card sm:flex-row">
      <Link
        href={`/dashboard/bookings/${booking.id}`}
        className="relative block h-36 shrink-0 bg-primary-soft outline-none sm:h-auto sm:w-44 lg:w-52"
        aria-hidden="true"
        tabIndex={-1}
      >
        {row.packageCoverUrl ? (
          <AppImage
            src={row.packageCoverUrl}
            alt={row.packageCoverAlt ?? title}
            fill
            sizes="(min-width: 640px) 200px, 100vw"
            className="object-cover"
          />
        ) : (
          <span className="flex h-full min-h-36 w-full items-center justify-center text-primary">
            <Luggage className="size-9" aria-hidden="true" />
          </span>
        )}
        <span className="absolute left-3 top-3"><BookingStatusBadge status={booking.status} /></span>
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground-muted">Booking {booking.reference}</p>
            <h2 className="mt-1 text-lg font-semibold leading-snug tracking-tight text-foreground">{title}</h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-foreground-muted">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" /> {destination}
            </p>
          </div>
          {!compact ? (
            <div className="text-left sm:text-right">
              <p className="text-lg font-bold tracking-tight text-foreground">{formatMoney(booking.total, booking.currency)}</p>
              <p className="text-xs text-foreground-muted">{booking.isCustomQuote ? "Custom — quoted by hand" : "Estimated total"}</p>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-foreground-muted">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-3.5" aria-hidden="true" /> {dateSummary(booking)}</span>
          <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden="true" /> {travellers} {travellers === 1 ? "traveller" : "travellers"}</span>
          <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" aria-hidden="true" /> Requested {formatDate(booking.createdAt)}</span>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          {compact ? (
            <p className="text-sm font-semibold text-foreground">{formatMoney(booking.total, booking.currency)} <span className="text-xs font-normal text-foreground-muted">estimated total</span></p>
          ) : (
            <p className="text-xs text-foreground-muted">
              {booking.specialRequests ? "Special requests noted" : "No special requests added"} · {booking.source === "manual" ? "Created by our team" : "Submitted online"}
            </p>
          )}
          <ButtonLink href={`/dashboard/bookings/${booking.id}`} variant="outline" size="sm">
            View details <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
