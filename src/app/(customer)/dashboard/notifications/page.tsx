import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/customer/page-header";
import { MarkAllNotificationsReadButton, MarkNotificationReadButton } from "@/components/customer/notification-buttons";
import { requireUser } from "@/lib/auth/session";
import { cn, formatDateTime } from "@/lib/utils";
import { getCustomerNotifications } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const user = await requireUser("/dashboard/notifications");
  const notifications = await getCustomerNotifications(user.id, 100);
  const unread = notifications.filter((item) => !item.readAt).length;

  return (
    <div>
      <PageHeader
        eyebrow="Notifications"
        title="Updates on your journeys"
        description="Booking status changes, quotations, confirmations and support replies. Email copies are sent only when an email provider is configured — these in-app notifications are always recorded."
        actions={unread > 0 ? <MarkAllNotificationsReadButton /> : undefined}
      />

      {notifications.length ? (
        <section className="overflow-hidden rounded-card border border-border bg-surface shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <p className="text-sm text-foreground-muted">
              {unread > 0 ? <><strong className="font-semibold text-foreground">{unread}</strong> unread</> : "You are all caught up"}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {notifications.length} total
            </p>
            <Bell className="size-4 text-foreground-subtle" aria-hidden="true" />
          </div>
          <ul className="divide-y divide-border">
            {notifications.map((notification) => {
              const unreadItem = !notification.readAt;
              const safeLink = notification.link && notification.link.startsWith("/") && !notification.link.startsWith("//") ? notification.link : null;
              return (
                <li key={notification.id} className={cn("flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between", unreadItem && "bg-primary-soft/25")}>
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-pill", unreadItem ? "bg-primary" : "bg-border-strong")} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className={cn("text-sm leading-snug", unreadItem ? "font-semibold text-foreground" : "font-medium text-foreground-muted")}>
                        {notification.title}
                        {unreadItem ? <span className="sr-only"> (unread)</span> : null}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{notification.body}</p>
                      <p className="mt-1.5 text-xs text-foreground-subtle">{formatDateTime(notification.createdAt)}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-5 sm:pl-0">
                    {safeLink ? (
                      <Link href={safeLink} className="inline-flex items-center gap-1 rounded-pill px-3 py-1.5 text-sm font-semibold text-primary underline-offset-4 hover:bg-primary-soft hover:underline">
                        View <ChevronRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    ) : null}
                    {unreadItem ? <MarkNotificationReadButton notificationId={notification.id} /> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <EmptyState
          icon={<Bell className="size-5" aria-hidden="true" />}
          title="No notifications yet"
          description="When your booking request is reviewed, a quotation arrives or our team replies to support, you will see it here."
        />
      )}
    </div>
  );
}
