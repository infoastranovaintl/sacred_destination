"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { logoutAction } from "@/server/actions/auth-actions";
import { homeForRoles } from "@/lib/permissions";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Destinations", href: "/destinations" },
  { label: "Explore", href: "/explore" },
  { label: "Contact", href: "/contact" },
];

export function SiteHeader({
  user,
}: {
  user: { fullName: string; primaryRole: string; roles: string[] } | null;
}) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const open = menuPath === pathname;
  const setOpen = (next: boolean) => setMenuPath(next ? pathname : null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setMenuPath(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  const accountHref = user ? homeForRoles(user.roles) : "/login";
  const accountLabel = user ? (user.primaryRole === "customer" ? "My account" : "Dashboard") : "Sign in";
  const isHome = pathname === "/";
  const overlay = isHome && !scrolled && !open;

  return (
    <header
      className={cn(
        "sticky top-0 z-40 border-b transition-all duration-200",
        overlay
          ? "border-transparent bg-transparent"
          : "border-border bg-background",
        !overlay && !scrolled && !open && "border-transparent",
      )}
    >
      <div className="page-shell flex h-20 items-center justify-between gap-4">
        <Logo inverted={overlay} />

        <nav aria-label="Main navigation" className="hidden items-center gap-6 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className={cn(
                "relative px-1 py-2 text-sm font-medium underline-offset-8 decoration-2 transition-colors",
                overlay
                  ? isActive(link.href)
                    ? "text-white underline decoration-white"
                    : "text-white/80 hover:text-white hover:underline hover:decoration-white/70"
                  : isActive(link.href)
                    ? "text-foreground underline decoration-primary"
                    : "text-foreground-muted hover:text-foreground hover:underline hover:decoration-foreground/35",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ButtonLink
            href={user ? accountHref : "/plan"}
            size="md"
            className={cn("hidden sm:inline-flex", overlay && "border border-white/30 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25")}
          >
            {user ? accountLabel : "Get started"}
          </ButtonLink>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={cn(
              "inline-flex size-10 items-center justify-center rounded-pill border transition-colors lg:hidden",
              overlay
                ? "border-white/30 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20"
                : "border-border bg-surface text-foreground",
            )}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 animate-[overlay-in_200ms_ease-out] bg-overlay"
          />
          <div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            data-lenis-prevent
            className="absolute right-0 top-0 flex h-dvh w-[min(20rem,85vw)] animate-[drawer-in_260ms_cubic-bezier(0.22,1,0.36,1)] flex-col overflow-y-auto overscroll-contain border-l border-border bg-surface px-5 pb-6 pt-5 shadow-floating"
          >
            <div className="flex items-center justify-between gap-4 pb-4">
              <Logo onClick={() => setOpen(false)} />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1 border-t border-border pt-4">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className={cn(
                    "rounded-field px-4 py-3 text-base font-medium transition-colors",
                    isActive(link.href) ? "bg-primary-soft text-primary" : "text-foreground hover:bg-surface-muted",
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="mt-4 grid gap-2 border-t border-border pt-4">
              {user ? (
                <>
                  <ButtonLink href={accountHref} size="lg" className="w-full" onClick={() => setOpen(false)}>
                    <LayoutDashboard className="size-4" aria-hidden="true" />
                    {user.primaryRole === "customer" ? "My account" : "Dashboard"}
                  </ButtonLink>
                  <form action={logoutAction}>
                    <Button type="submit" variant="ghost" size="lg" className="w-full">
                      <LogOut className="size-4" aria-hidden="true" />
                      Sign out
                    </Button>
                  </form>
                </>
              ) : (
                <ButtonLink href="/plan" size="lg" className="w-full" onClick={() => setOpen(false)}>
                  Get started
                </ButtonLink>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
