import Link from "next/link";
import { Plus } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { BookingCard } from "@/components/customer/booking-card";
import { requireUser } from "@/lib/auth/session";
import { cn } from "@/lib/utils";
import { getCustomerBookings } from "@/server/repositories/customer-repository";
import type { BookingStatus } from "@/types/booking";

export const dynamic = "force-dynamic";

const TABS: Array<{ key: string; label: string; statuses: BookingStatus[] | null }> = [
  { key: "all", label: "All trips", statuses: null },
  { key: "requests", label: "Requests & review", statuses: ["pending_review", "under_review", "quotation_sent", "awaiting_customer_response"] },
  { key: "upcoming", label: "Confirmed & upcoming", statuses: ["confirmed", "in_preparation"] },
  { key: "completed", label: "Completed", statuses: ["completed"] },
  { key: "closed", label: "Closed", statuses: ["cancelled", "rejected", "draft"] },
];

export default async function CustomerBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const user = await requireUser("/dashboard/bookings");
  const sp = await searchParams;
  const tabKey = typeof sp.tab === "string" ? sp.tab : "all";
  const activeTab = TABS.find((tab) => tab.key === tabKey) ?? TABS[0];
  const rows = await getCustomerBookings(user.id);
  const filtered = activeTab.statuses ? rows.filter((row) => activeTab.statuses!.includes(row.booking.status)) : rows;
  const countFor = (statuses: BookingStatus[] | null) => (statuses ? rows.filter((row) => statuses.includes(row.booking.status)).length : rows.length);

  return (
    <div>
      <PageHeader
        eyebrow="My trips"
        title="Trips & booking requests"
        description="Every request you send, every quotation from our team and every confirmed journey — with its full timeline."
        actions={<ButtonLink href="/plan"><Plus className="size-4" aria-hidden="true" /> Plan a new trip</ButtonLink>}
      />

      <nav aria-label="Filter trips" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {TABS.map((tab) => {
          const active = tab.key === activeTab.key;
          const count = countFor(tab.statuses);
          return (
            <Link
              key={tab.key}
              href={tab.key === "all" ? "/dashboard/bookings" : `/dashboard/bookings?tab=${tab.key}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
                active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
              )}
            >
              {tab.label}
              <span className={cn("rounded-pill px-1.5 py-0.5 text-[11px] font-semibold leading-none", active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-surface-muted text-foreground-muted")}>
                {count}
              </span>
            </Link>
          );
        })}
      </nav>

      {filtered.length ? (
        <div className="mt-6 space-y-4">
          {filtered.map((row) => (
            <BookingCard key={row.booking.id} row={row} />
          ))}
        </div>
      ) : (
        <EmptyState
          className="mt-6"
          title={rows.length === 0 ? "No trip requests yet" : "Nothing in this view"}
          description={
            rows.length === 0
              ? "When you send a booking request, it appears here immediately with its status and timeline. Our team reviews every request before anything is confirmed."
              : "Try another tab to see your other trips and requests."
          }
          action={
            rows.length === 0 ? (
              <div className="flex flex-wrap justify-center gap-2">
                <ButtonLink href="/plan">Plan your trip</ButtonLink>
                <ButtonLink href="/destinations" variant="outline">Browse destinations</ButtonLink>
              </div>
            ) : (
              <ButtonLink href="/dashboard/bookings" variant="outline">View all trips</ButtonLink>
            )
          }
        />
      )}
    </div>
  );
}
