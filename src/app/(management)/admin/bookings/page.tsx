import Link from "next/link";
import { CalendarPlus, Search } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination } from "@/components/ui/pagination";
import { PageHeader } from "@/components/customer/page-header";
import { BookingStatusBadge } from "@/components/customer/booking-status-badge";
import { Flash, TableWrap, Td, Th, pageNumber, param, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { formatMoney } from "@/lib/currency";
import { BOOKING_SOURCE_LABELS, BOOKING_STATUS_LABELS, PERMISSIONS, hasPermission } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { listAdminBookings } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

const STATUS_OPTIONS = Object.entries(BOOKING_STATUS_LABELS);

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  const user = await requirePermission(PERMISSIONS.BOOKINGS_VIEW, "/admin/bookings");
  const sp = await searchParams;
  const q = param(sp, "q") ?? "";
  const status = param(sp, "status") ?? "";
  const source = param(sp, "source") ?? "";
  const page = pageNumber(sp);
  const result = await listAdminBookings({ q, status: status || undefined, source: source || undefined, page });
  const canManage = hasPermission(user.permissions, PERMISSIONS.BOOKINGS_MANAGE);

  return (
    <div>
      <PageHeader
        eyebrow="Bookings"
        title="Booking requests & trips"
        description="Review online requests, create manual bookings, send quotations and move each trip through the workflow. Nothing is confirmed automatically."
        actions={canManage ? <ButtonLink href="/admin/bookings/new"><CalendarPlus className="size-4" aria-hidden="true" /> New manual booking</ButtonLink> : undefined}
      />
      <Flash searchParams={sp} />

      <form method="get" className="mb-6 grid gap-3 rounded-card border border-border bg-surface p-4 shadow-card md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_200px_180px_auto] xl:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="booking-q">Search</Label>
          <Input id="booking-q" name="q" defaultValue={q} placeholder="Reference, lead name or email" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="booking-status">Status</Label>
          <SelectField
            id="booking-status"
            name="status"
            defaultValue={status}
            options={[
              { value: "", label: "All statuses" },
              ...STATUS_OPTIONS.map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="booking-source">Source</Label>
          <SelectField
            id="booking-source"
            name="source"
            defaultValue={source}
            options={[
              { value: "", label: "All sources" },
              ...Object.entries(BOOKING_SOURCE_LABELS).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        <Button type="submit" variant="secondary"><Search className="size-4" aria-hidden="true" /> Filter</Button>
      </form>

      <p className="mb-3 text-sm text-foreground-muted">{result.total} {result.total === 1 ? "booking" : "bookings"} found</p>

      {result.items.length ? (
        <>
          <TableWrap>
            <thead className="border-b border-border bg-surface-muted/60">
              <tr>
                <Th>Reference</Th>
                <Th>Lead traveller</Th>
                <Th>Trip</Th>
                <Th>Travel dates</Th>
                <Th>Status</Th>
                <Th>Assigned</Th>
                <Th className="text-right">Estimate</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {result.items.map((booking) => (
                <tr key={booking.id} className="hover:bg-surface-muted/40">
                  <Td className="whitespace-nowrap">
                    <Link href={`/admin/bookings/${booking.id}`} className="font-semibold text-primary hover:underline">{booking.reference}</Link>
                    <p className="mt-0.5 text-xs text-foreground-muted">{BOOKING_SOURCE_LABELS[booking.source]} · {formatDate(booking.createdAt)}</p>
                  </Td>
                  <Td>
                    <p className="font-medium text-foreground">{booking.leadName}</p>
                    <p className="text-xs text-foreground-muted">{booking.leadEmail}</p>
                  </Td>
                  <Td>
                    <p className="text-foreground">{booking.packageName ?? "Custom trip"}</p>
                    <p className="text-xs text-foreground-muted">{booking.destinationName ?? "—"}</p>
                  </Td>
                  <Td className="whitespace-nowrap text-foreground-muted">
                    {booking.dateFlexible ? "Flexible" : booking.departureDate && booking.returnDate ? `${formatDate(booking.departureDate)} – ${formatDate(booking.returnDate)}` : "To be agreed"}
                  </Td>
                  <Td><BookingStatusBadge status={booking.status} /></Td>
                  <Td className="text-foreground-muted">{booking.assignedName ?? "Unassigned"}</Td>
                  <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatMoney(booking.total, booking.currency as "USD" | "NPR")}</Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
          <Pagination currentPage={result.page} totalPages={result.totalPages} basePath="/admin/bookings" searchParams={{ q: q || undefined, status: status || undefined, source: source || undefined }} className="mt-6" />
        </>
      ) : (
        <EmptyState
          title="No bookings match those filters"
          description="Try a different status or clear the search. New requests from the trip planner appear here immediately."
          action={<ButtonLink href="/admin/bookings" variant="outline">Clear filters</ButtonLink>}
        />
      )}
    </div>
  );
}
