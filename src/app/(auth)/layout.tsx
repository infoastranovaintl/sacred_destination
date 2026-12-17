import Link from "next/link";
import Image from "next/image";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { ButtonLink } from "@/components/ui/button";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
      <aside className="relative m-3 mr-0 hidden overflow-hidden rounded-hero bg-surface-inverse lg:block">
        <Image
          src="/images/seed/amalfi.jpg"
          alt="A coastal village above clear blue water in Italy"
          fill
          priority
          sizes="45vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-scrim" aria-hidden="true" />
        <div className="relative z-10 flex h-full flex-col justify-between p-10 text-on-image">
          <Logo inverted />
          <div className="max-w-md">
            <p className="mt-3 text-3xl font-bold leading-tight tracking-tight">
              Thoughtful journeys, planned with a real person.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-on-image-muted">
              Save places you love, follow every booking request and keep your travel documents in one calm, secure place.
            </p>
          </div>
        </div>
      </aside>

      <div className="flex min-h-screen flex-col px-5 py-5 sm:px-8">
        <header className="flex items-center justify-between gap-3">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <ThemeToggle />
            <ButtonLink href="/" variant="ghost" size="sm" className="hidden sm:inline-flex">
              Back to website
            </ButtonLink>
          </div>
        </header>

        <main id="main-content" className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>

        <footer className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-foreground-muted">
          <span>© {new Date().getFullYear()} Sacred Destination</span>
          <Link href="/legal/privacy-policy" className="underline-offset-4 hover:text-foreground hover:underline">Privacy</Link>
          <Link href="/legal/terms-of-service" className="underline-offset-4 hover:text-foreground hover:underline">Terms</Link>
        </footer>
      </div>
    </div>
  );
}
