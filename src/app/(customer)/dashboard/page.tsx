import Link from "next/link";
import { ArrowRight, Bell, CheckCircle2, Heart, Luggage } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { BookingCard } from "@/components/customer/booking-card";
import { ResendVerificationButton } from "@/components/customer/profile-forms";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime, initials } from "@/lib/utils";
import { getCustomerBookings, getCustomerNotifications, getCustomerSavedIds } from "@/server/repositories/customer-repository";
import type { BookingStatus } from "@/types/booking";

export const dynamic = "force-dynamic";

const UPCOMING: BookingStatus[] = ["confirmed", "in_preparation"];
const IN_PROGRESS: BookingStatus[] = ["pending_review", "under_review", "quotation_sent", "awaiting_customer_response"];

export default async function CustomerOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string | string[] }>;
}) {
  const user = await requireUser("/dashboard");
  const sp = await searchParams;
  const welcome = sp.welcome === "1";
  const [bookingRows, savedIds, notificationRows] = await Promise.all([
    getCustomerBookings(user.id),
    getCustomerSavedIds(user.id),
    getCustomerNotifications(user.id, 6),
  ]);

  const inProgress = bookingRows.filter((row) => IN_PROGRESS.includes(row.booking.status));
  const upcoming = bookingRows.filter((row) => UPCOMING.includes(row.booking.status));
  const savedCount = savedIds.destinationIds.size + savedIds.packageIds.size;
  const unreadCount = notificationRows.filter((item) => !item.readAt).length;
  const firstName = user.fullName.split(/\s+/)[0] || user.fullName;

  const stats = [
    { label: "Upcoming trips", value: upcoming.length, icon: Luggage, href: "/dashboard/bookings?tab=upcoming" },
    { label: "Requests in progress", value: inProgress.length, icon: CheckCircle2, href: "/dashboard/bookings?tab=requests" },
    { label: "Saved places & trips", value: savedCount, icon: Heart, href: "/dashboard/saved" },
    { label: "Unread notifications", value: unreadCount, icon: Bell, href: "/dashboard/notifications" },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Traveller dashboard"
        title={`Welcome back, ${firstName}`}
        description="Follow your trip requests, review quotations and keep everything for your next journey in one place."
        actions={
          <>
            <ButtonLink href="/plan">Plan a new trip <ArrowRight className="size-4" aria-hidden="true" /></ButtonLink>
            <ButtonLink href="/dashboard/support" variant="outline">Get support</ButtonLink>
          </>
        }
      />

      <div className="space-y-4">
        {welcome ? (
          <Alert variant="success">Your account is ready. Welcome to Sacred Destination — your saved trips and requests will appear here.</Alert>
        ) : null}
        {!user.emailVerifiedAt ? (
          <Alert variant="warning" title="Your email address is not verified yet">
            <p>Verifying your email keeps booking updates and travel documents secure. Check your inbox, or request a fresh link.</p>
            <div className="mt-3"><ResendVerificationButton /></div>
          </Alert>
        ) : null}
      </div>

      <section aria-label="Your account at a glance" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="group rounded-panel border border-border bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-border-strong hover:shadow-dropdown"
          >
            <div className="flex items-start justify-between gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-field bg-primary-soft text-primary ring-1 ring-primary/10">
                <stat.icon className="size-5" aria-hidden="true" />
              </span>
              <ArrowRight className="mt-1 size-4 text-foreground-subtle transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </div>
            <p className="mt-5 text-3xl font-bold leading-none tracking-tight text-foreground">{stat.value}</p>
            <p className="mt-2 text-sm text-foreground-muted">{stat.label}</p>
          </Link>
        ))}
      </section>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)] 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="upcoming-trips">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 id="upcoming-trips" className="text-xl font-semibold tracking-tight text-foreground">Upcoming trips</h2>
                <p className="mt-1 text-sm text-foreground-muted">Confirmed journeys and trips being prepared for departure.</p>
              </div>
              <Link href="/dashboard/bookings?tab=upcoming" className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline">View all</Link>
            </div>
            {upcoming.length ? (
              <div className="mt-4 space-y-4">
                {upcoming.slice(0, 3).map((row) => (
                  <BookingCard key={row.booking.id} row={row} />
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-card border border-dashed border-border-strong bg-surface/60 px-6 py-8 text-center">
                <p className="text-sm font-medium text-foreground">No confirmed trips yet</p>
                <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-foreground-muted">
                  Once our team reviews your request and confirms the arrangements, your trip will appear here with its
                  timeline and documents.
                </p>
                <ButtonLink href="/destinations" variant="outline" size="sm" className="mt-4">Browse destinations</ButtonLink>
              </div>
            )}
          </section>

          <section aria-labelledby="requests-progress">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 id="requests-progress" className="text-xl font-semibold tracking-tight text-foreground">Requests in progress</h2>
                <p className="mt-1 text-sm text-foreground-muted">Pending requests, quotations awaiting your response and reviews by our team.</p>
              </div>
              <Link href="/dashboard/bookings?tab=requests" className="shrink-0 text-sm font-medium text-primary underline-offset-4 hover:underline">View all</Link>
            </div>
            {inProgress.length ? (
              <div className="mt-4 space-y-4">
                {inProgress.slice(0, 4).map((row) => (
                  <BookingCard key={row.booking.id} row={row} compact />
                ))}
              </div>
            ) : bookingRows.length === 0 ? (
              <EmptyState
                className="mt-4"
                title="Start planning your first journey"
                description="Choose a destination and journey, see a clear estimate and send a booking request. Every request is reviewed by a real travel specialist."
                action={<ButtonLink href="/plan">Plan your trip</ButtonLink>}
              />
            ) : (
              <div className="mt-4 rounded-card border border-dashed border-border-strong bg-surface/60 px-6 py-8 text-center">
                <p className="text-sm font-medium text-foreground">Nothing waiting on review</p>
                <p className="mt-1 text-sm text-foreground-muted">New requests and quotations will show up here.</p>
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section aria-labelledby="recent-notifications" className="rounded-card border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 id="recent-notifications" className="text-base font-semibold text-foreground">Notifications</h2>
              <Link href="/dashboard/notifications" className="text-xs font-medium text-primary underline-offset-4 hover:underline">View all</Link>
            </div>
            {notificationRows.length ? (
              <ul className="mt-4 divide-y divide-border">
                {notificationRows.slice(0, 5).map((notification) => (
                  <li key={notification.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start gap-2.5">
                      <span className={`mt-1.5 size-2 shrink-0 rounded-pill ${notification.readAt ? "bg-border-strong" : "bg-primary"}`} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className={`text-sm leading-snug ${notification.readAt ? "font-medium text-foreground-muted" : "font-semibold text-foreground"}`}>
                          {notification.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-foreground-muted">{notification.body}</p>
                        <p className="mt-1 text-[11px] text-foreground-subtle">{formatDateTime(notification.createdAt)}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
                Updates about your requests, quotations and support conversations will appear here.
              </p>
            )}
          </section>

          <section className="rounded-card border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center gap-3">
              {user.avatarUrl ? (
                <span className="relative size-11 shrink-0 overflow-hidden rounded-pill bg-surface-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={user.avatarUrl} alt="" className="size-full object-cover" />
                </span>
              ) : (
                <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-sm font-semibold text-primary">{initials(user.fullName)}</span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{user.fullName}</p>
                <p className="truncate text-xs text-foreground-muted">{user.email}</p>
              </div>
            </div>
            <ul className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <li><Link href="/dashboard/profile" className="text-foreground-muted underline-offset-4 hover:text-primary hover:underline">Edit profile &amp; password</Link></li>
              <li><Link href="/dashboard/saved" className="text-foreground-muted underline-offset-4 hover:text-primary hover:underline">Review saved places</Link></li>
              <li><Link href="/dashboard/documents" className="text-foreground-muted underline-offset-4 hover:text-primary hover:underline">Open travel documents</Link></li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}
