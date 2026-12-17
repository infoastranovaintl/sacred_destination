import Link from "next/link";
import { ArrowUpRight, CalendarPlus, Clock3, Images, Inbox, LifeBuoy, Map, Newspaper, Star } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { BookingStatusBadge } from "@/components/customer/booking-status-badge";
import { Panel, StatCard, TableWrap, Td, Th } from "@/components/admin/ui";
import { formatMoney } from "@/lib/currency";
import { PERMISSIONS, hasPermission } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getAdminOverview } from "@/server/repositories/admin-repository";
import type { AuthUser } from "@/lib/auth/session";

export async function OverviewView({ user, workspace }: { user: AuthUser; workspace: "admin" | "manager" | "staff" }) {
  const data = await getAdminOverview();
  const can = (permission: string) => hasPermission(user.permissions, permission);
  const heading =
    workspace === "staff"
      ? { eyebrow: "Staff workspace", title: "Your work queue", description: "Review new requests, prepare quotations and reply to customers. Bookings are confirmed only by staff — payments are never taken online." }
      : workspace === "manager"
        ? { eyebrow: "Manager workspace", title: "Operations overview", description: "Follow booking requests, enquiries and support across the team. Every confirmed trip is approved manually." }
        : { eyebrow: "Management", title: "Management overview", description: "Bookings, content and operations at a glance. Payments are never collected online — staff confirm every trip manually." };

  const quickActions = [
    can(PERMISSIONS.BOOKINGS_MANAGE) ? { href: "/admin/bookings/new", label: "New manual booking", icon: CalendarPlus } : null,
    can(PERMISSIONS.DESTINATIONS_MANAGE) ? { href: "/admin/destinations/new", label: "Add destination", icon: Map } : null,
    can(PERMISSIONS.PACKAGES_MANAGE) ? { href: "/admin/packages/new", label: "Add package", icon: CalendarPlus } : null,
    can(PERMISSIONS.BLOG_MANAGE) ? { href: "/admin/blog/new", label: "Write journal post", icon: Newspaper } : null,
    can(PERMISSIONS.MEDIA_MANAGE) ? { href: "/admin/media", label: "Upload media", icon: Images } : null,
  ].filter((action): action is { href: string; label: string; icon: typeof Map } => Boolean(action));

  return (
    <div>
      <PageHeader
        eyebrow={heading.eyebrow}
        title={heading.title}
        description={heading.description}
        actions={
          can(PERMISSIONS.BOOKINGS_VIEW) ? (
            <ButtonLink href="/admin/bookings" variant="outline">
              Open bookings <ArrowUpRight className="size-4" aria-hidden="true" />
            </ButtonLink>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="All bookings" value={data.totalBookings} hint={`${data.statusCounts.pending_review ?? 0} awaiting review · ${data.statusCounts.confirmed ?? 0} confirmed`} tone="primary" />
        <StatCard label="In review" value={(data.statusCounts.pending_review ?? 0) + (data.statusCounts.under_review ?? 0)} hint="Requests that need a quotation or decision" tone="warning" />
        <StatCard
          label="Confirmed value"
          value={
            data.confirmedValue.length
              ? data.confirmedValue.map((entry) => formatMoney(entry.total, entry.currency as "USD" | "NPR")).join(" · ")
              : formatMoney("0", "USD")
          }
          hint="Estimated totals of confirmed, in-preparation and completed trips (not payments collected)."
          tone="success"
        />
        <StatCard label="Attention queue" value={data.attention.length} hint="Requests waiting for the team" tone="accent" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Link href="/admin/enquiries" className="rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted"><Inbox className="size-3.5" aria-hidden="true" /> Open enquiries</p>
          <p className="mt-2 text-xl font-bold text-foreground tabular-nums">{data.activeEnquiries}</p>
        </Link>
        <Link href="/admin/support" className="rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted"><LifeBuoy className="size-3.5" aria-hidden="true" /> Support requests</p>
          <p className="mt-2 text-xl font-bold text-foreground tabular-nums">{data.activeSupport}</p>
        </Link>
        <Link href="/admin/reviews" className="rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted"><Star className="size-3.5" aria-hidden="true" /> Reviews pending</p>
          <p className="mt-2 text-xl font-bold text-foreground tabular-nums">{data.pendingReviews}</p>
        </Link>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Published content</p>
          <p className="mt-2 text-sm text-foreground"><strong className="text-xl font-bold tabular-nums">{data.publishedDestinations}</strong> destinations · <strong className="text-xl font-bold tabular-nums">{data.publishedPackages}</strong> packages</p>
        </div>
        <div className="rounded-card border border-border bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Accounts</p>
          <p className="mt-2 text-sm text-foreground"><strong className="text-xl font-bold tabular-nums">{data.activeUsers}</strong> active of {data.totalUsers}</p>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Needs attention" description="Requests waiting for review, a quotation response or manual confirmation." actions={<ButtonLink href="/admin/bookings?status=pending_review" variant="ghost" size="sm">Pending review</ButtonLink>}>
            {data.attention.length ? (
              <ul className="divide-y divide-border">
                {data.attention.map((booking) => (
                  <li key={booking.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground">
                        <Link href={`/admin/bookings/${booking.id}`} className="hover:text-primary">{booking.reference}</Link>
                        <span className="ml-2 font-normal text-foreground-muted">{booking.leadName}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-foreground-muted">
                        {formatMoney(booking.total, booking.currency as "USD" | "NPR")} · requested {formatDate(booking.createdAt)} · {booking.assignedName ? `Assigned to ${booking.assignedName}` : "Unassigned"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <BookingStatusBadge status={booking.status} />
                      <ButtonLink href={`/admin/bookings/${booking.id}`} variant="outline" size="sm">Open</ButtonLink>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Nothing needs attention" description="New requests and customer quotation responses will appear here." className="py-8" />
            )}
          </Panel>

          <Panel title="Recent bookings" description="The latest requests and manual bookings." actions={<ButtonLink href="/admin/bookings" variant="ghost" size="sm">View all</ButtonLink>} className="[&>div]:p-0">
            {data.recentBookings.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse">
                  <thead className="border-b border-border bg-surface-muted/60">
                    <tr>
                      <Th>Reference</Th>
                      <Th>Lead traveller</Th>
                      <Th>Trip</Th>
                      <Th>Status</Th>
                      <Th className="text-right">Estimate</Th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.recentBookings.map((booking) => (
                      <tr key={booking.id} className="hover:bg-surface-muted/40">
                        <Td className="whitespace-nowrap font-medium">
                          <Link href={`/admin/bookings/${booking.id}`} className="text-primary hover:underline">{booking.reference}</Link>
                        </Td>
                        <Td>
                          <p className="font-medium text-foreground">{booking.leadName}</p>
                          <p className="text-xs text-foreground-muted">{booking.leadEmail}</p>
                        </Td>
                        <Td>
                          <p className="text-foreground">{booking.packageName ?? "Custom trip"}</p>
                          <p className="text-xs text-foreground-muted">{booking.destinationName ?? "—"}</p>
                        </Td>
                        <Td><BookingStatusBadge status={booking.status} /></Td>
                        <Td className="whitespace-nowrap text-right font-semibold tabular-nums">{formatMoney(booking.total, booking.currency as "USD" | "NPR")}</Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-5"><EmptyState title="No bookings yet" description="Booking requests from the website and manual bookings will appear here." /></div>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          {quickActions.length ? (
            <Panel title="Quick actions">
              <ul className="space-y-1.5">
                {quickActions.map((action) => {
                  const Icon = action.icon;
                  return (
                    <li key={action.href}>
                      <Link href={action.href} className="flex items-center justify-between gap-3 rounded-field border border-border bg-background px-3.5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted">
                        <span className="flex items-center gap-2.5"><Icon className="size-4 text-primary" aria-hidden="true" /> {action.label}</span>
                        <ArrowUpRight className="size-3.5 text-foreground-subtle" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          <Panel title="Recent activity" description={can(PERMISSIONS.AUDIT_VIEW) ? "Latest entries from the audit log." : "Latest actions recorded in the audit log."}>
            {data.recentAudit.length ? (
              <ul className="space-y-3.5">
                {data.recentAudit.map((entry) => (
                  <li key={entry.id} className="flex gap-2.5">
                    <Clock3 className="mt-0.5 size-3.5 shrink-0 text-foreground-subtle" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-sm leading-snug text-foreground">{entry.description}</p>
                      <p className="mt-0.5 text-xs text-foreground-muted">{entry.actorEmail ?? "System"} · {formatDateTime(entry.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-foreground-muted">No activity recorded yet.</p>
            )}
            {can(PERMISSIONS.AUDIT_VIEW) ? (
              <div className="mt-4 border-t border-border pt-4">
                <ButtonLink href="/admin/audit" variant="outline" size="sm" className="w-full">Open audit log</ButtonLink>
              </div>
            ) : null}
          </Panel>
        </aside>
      </div>
    </div>
  );
}

void TableWrap;
