import Link from "next/link";
import { LogOut } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ManagementNav } from "@/components/layout/management-nav";
import { logoutAction } from "@/server/actions/auth-actions";
import { ROLE_DEFINITIONS } from "@/lib/permissions";
import { initials } from "@/lib/utils";

const ROLE_LABELS: Record<string, string> = Object.fromEntries(ROLE_DEFINITIONS.map((role) => [role.name, role.label]));

export function ManagementShell({
  user,
  permissions,
  children,
}: {
  user: { id: string; fullName: string; email: string; avatarUrl: string | null; primaryRole: string };
  permissions: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,var(--sd-color-surface-muted)_0%,var(--sd-color-background)_16rem)] lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
      <aside className="hidden border-r border-border bg-surface/95 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col">
        <div className="flex h-16 shrink-0 items-center border-b border-border px-5">
          <Logo />
        </div>
        <div className="px-5 pt-4">
          <p className="rounded-field border border-border bg-surface-muted px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-muted">
            {ROLE_LABELS[user.primaryRole] ?? "Staff"} workspace
          </p>
          <p className="mt-2 px-1 text-xs leading-relaxed text-foreground-subtle">Manage bookings, content, and operations.</p>
        </div>
        <ManagementNav permissions={permissions} variant="sidebar" />
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-40 border-b border-border/80 bg-background/92 backdrop-blur-md">
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <span className="lg:hidden">
                <Logo />
              </span>
              <div className="hidden min-w-0 lg:block">
                <p className="truncate text-sm font-semibold text-foreground">{ROLE_LABELS[user.primaryRole] ?? "Staff"} workspace</p>
                <p className="truncate text-xs text-foreground-muted">Sacred Destination operations</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <ThemeToggle />
              <Link
                href={`/admin/users/${user.id}`}
                className="hidden items-center gap-2 rounded-pill border border-border bg-surface px-2 py-1.5 pr-3 text-sm transition-colors hover:bg-surface-muted md:flex"
                title="Your account"
              >
                {user.avatarUrl ? (
                  <span className="relative size-7 overflow-hidden rounded-pill bg-surface-muted">
                    <AppImage src={user.avatarUrl} alt="" fill sizes="28px" className="object-cover" />
                  </span>
                ) : (
                  <span className="flex size-7 items-center justify-center rounded-pill bg-primary-soft text-[11px] font-semibold text-primary">
                    {initials(user.fullName)}
                  </span>
                )}
                <span className="max-w-32 truncate font-medium text-foreground">{user.fullName}</span>
              </Link>
              <form action={logoutAction}>
                <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
                  <LogOut className="size-4" aria-hidden="true" />
                </Button>
              </form>
            </div>
          </div>
          <div className="border-t border-border/70 px-2 lg:hidden">
            <ManagementNav permissions={permissions} variant="mobile" />
          </div>
        </header>

        <main id="main-content" className="flex-1">
          <div className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</div>
        </main>

        <footer className="border-t border-border py-5">
          <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-1.5 px-4 text-xs text-foreground-muted sm:flex-row sm:px-6 lg:px-8">
            <p>© {new Date().getFullYear()} Sacred Destination · Management workspace</p>
            <p>Payments are never collected online. Staff confirm every booking manually.</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
