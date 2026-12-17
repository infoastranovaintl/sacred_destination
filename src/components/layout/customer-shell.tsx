import Link from "next/link";
import { LogOut } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { DashboardNav } from "@/components/layout/dashboard-nav";
import { logoutAction } from "@/server/actions/auth-actions";
import { initials } from "@/lib/utils";

export function CustomerShell({
  user,
  unreadCount,
  workspaceHref,
  children,
}: {
  user: { fullName: string; email: string; avatarUrl: string | null };
  unreadCount: number;
  workspaceHref: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[linear-gradient(180deg,var(--sd-color-surface-muted)_0%,var(--sd-color-background)_18rem)]">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-background/92 backdrop-blur-md">
        <div className="page-shell flex min-h-[4.25rem] items-center justify-between gap-3 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <span className="hidden rounded-pill border border-border bg-surface px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-muted xl:inline-flex">
              Traveller dashboard
            </span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <ButtonLink href="/plan" size="sm" className="hidden md:inline-flex">Plan a trip</ButtonLink>
            {workspaceHref ? (
              <ButtonLink href={workspaceHref} variant="outline" size="sm" className="hidden lg:inline-flex">Workspace</ButtonLink>
            ) : null}
            <ThemeToggle />
            <Link
              href="/dashboard/profile"
              aria-label="Open your profile"
              className="flex items-center gap-2 rounded-pill border border-transparent p-1 transition-colors hover:border-border hover:bg-surface sm:pr-3"
            >
              {user.avatarUrl ? (
                <span className="relative size-9 overflow-hidden rounded-pill bg-surface-muted ring-1 ring-border">
                  <AppImage src={user.avatarUrl} alt="" fill sizes="36px" className="object-cover" />
                </span>
              ) : (
                <span className="flex size-9 items-center justify-center rounded-pill bg-primary-soft text-xs font-semibold text-primary ring-1 ring-primary/10">
                  {initials(user.fullName)}
                </span>
              )}
              <span className="hidden min-w-0 max-w-32 truncate text-sm font-medium text-foreground lg:block">{user.fullName}</span>
            </Link>
            <form action={logoutAction}>
              <Button type="submit" variant="ghost" size="icon" aria-label="Sign out" title="Sign out">
                <LogOut className="size-4" aria-hidden="true" />
              </Button>
            </form>
          </div>
        </div>
        <div className="border-t border-border/70">
          <div className="page-shell">
            <DashboardNav unreadCount={unreadCount} />
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <div className="page-shell py-6 sm:py-8 lg:py-10">{children}</div>
      </main>

      <footer className="border-t border-border py-6">
        <div className="page-shell flex flex-col items-center justify-between gap-2 text-xs text-foreground-muted sm:flex-row">
          <p>© {new Date().getFullYear()} Sacred Destination · Traveller dashboard</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">Public website</Link>
            <Link href="/contact" className="underline-offset-4 hover:text-foreground hover:underline">Contact us</Link>
            <Link href="/legal/privacy-policy" className="underline-offset-4 hover:text-foreground hover:underline">Privacy</Link>
            <Link href="/legal/terms-of-service" className="underline-offset-4 hover:text-foreground hover:underline">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
