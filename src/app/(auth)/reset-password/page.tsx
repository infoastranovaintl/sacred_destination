import Link from "next/link";
import { ResetPasswordForm } from "@/components/forms/auth-forms";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Reset password",
  description: "Choose a new password for your Sacred Destination account.",
  path: "/reset-password",
  noIndex: true,
});

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  if (!token || token.length < 20) {
    return (
      <div>
        <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">Reset link missing or invalid</h1>
        <Alert variant="warning" className="mt-5">
          This password reset link is incomplete or has expired. Request a new one and use the latest email or
          development link.
        </Alert>
        <div className="mt-6 flex flex-col gap-2.5">
          <ButtonLink href="/forgot-password" size="lg" className="w-full">Request a new reset link</ButtonLink>
          <Link href="/login" className="text-center text-sm font-medium text-primary underline-offset-4 hover:underline">Back to sign in</Link>
        </div>
      </div>
    );
  }
  return <ResetPasswordForm token={token} />;
}
