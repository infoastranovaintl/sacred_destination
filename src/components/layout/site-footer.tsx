import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import type { SiteSettingsMap } from "@/types/domain";
import type { Destination } from "@/db/schema";

export function SiteFooter({
  settings,
  destinations,
}: {
  settings: SiteSettingsMap;
  destinations: Array<Pick<Destination, "name" | "slug" | "country">>;
}) {
  const year = new Date().getFullYear();
  const socials = [
    { label: "Instagram", href: settings.instagramUrl },
    { label: "Facebook", href: settings.facebookUrl },
    { label: "Pinterest", href: settings.pinterestUrl },
    { label: "LinkedIn", href: settings.linkedinUrl },
  ].filter((social) => social.href);

  return (
    <footer className="border-t border-border bg-background">
      <div className="page-shell py-12 md:py-16">
        <div className="grid gap-10 md:grid-cols-[1.2fr_1fr_1fr] md:gap-12">
          <div>
            <Logo />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-foreground-muted">{settings.footerIntro}</p>
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2">
              {socials.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sm text-foreground-muted transition-colors hover:text-foreground"
                >
                  {social.label}
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-subtle">Explore</p>
            <ul className="mt-4 space-y-3 text-sm text-foreground-muted">
              <li><Link className="transition-colors hover:text-foreground" href="/destinations">Destinations</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/plan">Plan a trip</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/blog">Journal</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/about">About</Link></li>
              <li><Link className="transition-colors hover:text-foreground" href="/contact">Contact</Link></li>
            </ul>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-subtle">Contact</p>
            <ul className="mt-4 space-y-3 text-sm text-foreground-muted">
              <li><a className="transition-colors hover:text-foreground" href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a></li>
              <li><a className="transition-colors hover:text-foreground" href={`tel:${settings.contactPhone.replace(/[^+\d]/g, "")}`}>{settings.contactPhone}</a></li>
              <li className="leading-relaxed">{settings.contactAddress}</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-4 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-foreground-muted">© {year} {settings.brandName}. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <Link className="text-sm text-foreground-muted transition-colors hover:text-foreground" href="/legal/privacy-policy">Privacy</Link>
            <Link className="text-sm text-foreground-muted transition-colors hover:text-foreground" href="/legal/terms-of-service">Terms</Link>
            <ThemeToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}
