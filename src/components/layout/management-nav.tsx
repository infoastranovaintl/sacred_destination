"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CalendarCheck,
  Compass,
  FileStack,
  Files,
  Globe2,
  Home,
  Images,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Mail,
  Map,
  MessageSquareQuote,
  Newspaper,
  ScrollText,
  Settings,
  Star,
  Tags,
  Users,
  Wallet,
} from "lucide-react";
import { PERMISSIONS, hasPermission } from "@/lib/permissions";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  permission: string;
  exact?: boolean;
};

const SECTIONS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Workspace",
    items: [
      { href: "/admin", label: "Overview", icon: LayoutDashboard, permission: PERMISSIONS.DASHBOARD_VIEW, exact: true },
      { href: "/admin/bookings", label: "Bookings", icon: CalendarCheck, permission: PERMISSIONS.BOOKINGS_VIEW },
      { href: "/admin/enquiries", label: "Enquiries", icon: Inbox, permission: PERMISSIONS.ENQUIRIES_MANAGE },
      { href: "/admin/support", label: "Support", icon: LifeBuoy, permission: PERMISSIONS.SUPPORT_MANAGE },
    ],
  },
  {
    label: "Website",
    items: [
      { href: "/admin/destinations", label: "Destinations", icon: Map, permission: PERMISSIONS.DESTINATIONS_MANAGE },
      { href: "/admin/packages", label: "Packages", icon: Compass, permission: PERMISSIONS.PACKAGES_MANAGE },
      { href: "/admin/blog", label: "Travel journal", icon: Newspaper, permission: PERMISSIONS.BLOG_MANAGE },
      { href: "/admin/pages", label: "Pages", icon: Files, permission: PERMISSIONS.PAGES_MANAGE },
      { href: "/admin/homepage", label: "Homepage", icon: Home, permission: PERMISSIONS.CMS_MANAGE },
      { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote, permission: PERMISSIONS.TESTIMONIALS_MANAGE },
      { href: "/admin/reviews", label: "Reviews", icon: Star, permission: PERMISSIONS.REVIEWS_MODERATE },
      { href: "/admin/media", label: "Media library", icon: Images, permission: PERMISSIONS.MEDIA_MANAGE },
    ],
  },
  {
    label: "Insights",
    items: [
      { href: "/admin/reports", label: "Reports", icon: BarChart3, permission: PERMISSIONS.REPORTS_VIEW },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText, permission: PERMISSIONS.AUDIT_VIEW },
      { href: "/admin/emails", label: "Email log", icon: Mail, permission: PERMISSIONS.AUDIT_VIEW },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/users", label: "Users", icon: Users, permission: PERMISSIONS.USERS_VIEW },
      { href: "/admin/roles", label: "Roles & access", icon: Tags, permission: PERMISSIONS.USERS_VIEW },
      { href: "/admin/currency", label: "Currency & rates", icon: Wallet, permission: PERMISSIONS.CURRENCY_MANAGE },
      { href: "/admin/settings", label: "Site settings", icon: Settings, permission: PERMISSIONS.SETTINGS_MANAGE },
    ],
  },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function ManagementNav({
  permissions,
  variant,
}: {
  permissions: string[];
  variant: "sidebar" | "mobile";
}) {
  const pathname = usePathname();
  const sections = SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => hasPermission(permissions, item.permission)),
  })).filter((section) => section.items.length > 0);
  const allItems = sections.flatMap((section) => section.items);

  if (variant === "mobile") {
    return (
      <nav aria-label="Management" className="no-scrollbar flex gap-1 overflow-x-auto py-2">
        {allItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-pill px-3 py-2 text-sm font-medium transition-colors",
                active ? "bg-primary-soft text-primary" : "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Management" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {sections.map((section) => (
        <div key={section.label}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-subtle">{section.label}</p>
          <ul className="mt-1.5 space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-field px-3 py-2 text-sm font-medium transition-colors",
                      active ? "bg-primary-soft text-primary" : "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <div className="border-t border-border px-3 pt-4">
        <ul className="space-y-0.5">
          <li>
            <Link href="/" className="flex items-center gap-2.5 rounded-field px-3 py-2 text-sm font-medium text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground">
              <Globe2 className="size-4" aria-hidden="true" /> Public website
            </Link>
          </li>
          <li>
            <Link href="/dashboard" className="flex items-center gap-2.5 rounded-field px-3 py-2 text-sm font-medium text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground">
              <BookOpen className="size-4" aria-hidden="true" /> Traveller dashboard
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}

// Re-exported for shells that want to show the current workspace label.
export { FileStack };
