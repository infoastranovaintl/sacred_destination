import { CheckCircle2, MailWarning } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";
import { buildMetadata } from "@/lib/seo";
import { verifyEmailToken } from "@/server/services/account-service";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Verify email",
  description: "Confirm your email address for your Sacred Destination account.",
  path: "/verify-email",
  noIndex: true,
});

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  const user = await getCurrentUser();
  const outcome = token ? await verifyEmailToken(token) : null;
  const ok = outcome?.ok ?? false;

  return (
    <div className="text-center">
      <span className={`mx-auto flex size-14 items-center justify-center rounded-pill ${ok ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
        {ok ? <CheckCircle2 className="size-7" aria-hidden="true" /> : <MailWarning className="size-7" aria-hidden="true" />}
      </span>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground">
        {ok ? "Your email is verified" : token ? "This link cannot be used" : "Check your inbox"}
      </h1>
      <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-foreground-muted">
        {outcome
          ? outcome.message
          : "Open the verification link from your email to confirm your address. If email delivery is not configured in this environment, you can request a fresh link from your dashboard."}
      </p>
      <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
        {ok && user ? (
          <ButtonLink href="/dashboard" size="lg">Go to your dashboard</ButtonLink>
        ) : ok ? (
          <ButtonLink href="/login?verified=1" size="lg">Sign in</ButtonLink>
        ) : user ? (
          <ButtonLink href="/dashboard" size="lg">Open dashboard</ButtonLink>
        ) : (
          <ButtonLink href="/login" size="lg">Sign in</ButtonLink>
        )}
        <ButtonLink href="/" variant="outline" size="lg">Back to website</ButtonLink>
      </div>
    </div>
  );
}
