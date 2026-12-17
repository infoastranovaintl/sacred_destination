import Link from "next/link";
import { Home, MapPin } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="border-b border-border bg-surface">
        <div className="page-shell flex h-16 items-center justify-between">
          <Logo />
          <Link href="/" className="text-sm font-medium text-foreground-muted hover:text-foreground">Back to home</Link>
        </div>
      </header>
      <main className="page-shell flex flex-1 flex-col items-center justify-center py-16 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">404 — Page not found</p>
        <h1 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          This path does not lead anywhere.
        </h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-foreground-muted">
          The page may have moved, or the link could be incorrect. Let us guide you back to the journey.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/"><Home className="size-4" aria-hidden="true" /> Go to homepage</ButtonLink>
          <ButtonLink href="/destinations" variant="outline"><MapPin className="size-4" aria-hidden="true" /> Explore destinations</ButtonLink>
        </div>
      </main>
    </div>
  );
}
