import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { homeForRoles } from "@/lib/permissions";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Access denied",
  description: "You do not have permission to view this page.",
  path: "/unauthorized",
  noIndex: true,
});

export default async function UnauthorizedPage() {
  const user = await getCurrentUser();
  const home = user ? homeForRoles(user.roles) : "/login";
  return (
    <section className="page-shell flex min-h-[60vh] items-center justify-center py-16">
      <div className="w-full max-w-lg rounded-panel border border-border bg-surface p-8 text-center shadow-card sm:p-10">
        <span className="mx-auto flex size-14 items-center justify-center rounded-pill bg-warning-soft text-warning">
          <ShieldAlert className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">You do not have permission to open this page</h1>
        <p className="mt-3 text-sm leading-relaxed text-foreground-muted">
          {user
            ? "Your account does not include access to this area. If you believe this is a mistake, contact an administrator."
            : "Sign in with an account that has access to this area."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <ButtonLink href={home}>{user ? "Go to your workspace" : "Sign in"}</ButtonLink>
          <ButtonLink href="/" variant="outline">Back to home</ButtonLink>
        </div>
        <p className="mt-5 text-xs text-foreground-muted">
          Need help? <Link href="/contact" className="font-medium text-primary underline-offset-4 hover:underline">Contact our team</Link>.
        </p>
      </div>
    </section>
  );
}
