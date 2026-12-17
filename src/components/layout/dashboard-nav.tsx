"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  FileText,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  Luggage,
  Star,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/bookings", label: "My trips", icon: Luggage },
  { href: "/dashboard/saved", label: "Saved", icon: Heart },
  { href: "/dashboard/documents", label: "Documents", icon: FileText },
  { href: "/dashboard/reviews", label: "Reviews", icon: Star },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell, badgeKey: "notifications" as const },
  { href: "/dashboard/support", label: "Support", icon: LifeBuoy },
  { href: "/dashboard/profile", label: "Profile", icon: UserRound },
];

export function DashboardNav({ unreadCount = 0 }: { unreadCount?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard" className="no-scrollbar relative -mx-1 flex gap-1 overflow-x-auto px-1 py-2">
      {ITEMS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-pill px-3.5 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary-soft text-primary" : "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
            )}
          >
            <Icon className="size-4" aria-hidden="true" />
            {item.label}
            {item.badgeKey === "notifications" && unreadCount > 0 ? (
              <span className="ml-0.5 inline-flex min-w-5 items-center justify-center rounded-pill bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground">
                {unreadCount > 99 ? "99+" : unreadCount}
                <span className="sr-only"> unread</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
