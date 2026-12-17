import { notFound } from "next/navigation";
import { CheckCircle2, LogOut, MailWarning, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/customer/page-header";
import {
  AvatarUploadForm,
  ChangePasswordForm,
  ProfileForm,
  ResendVerificationButton,
} from "@/components/customer/profile-forms";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/utils";
import { logoutAction } from "@/server/actions/auth-actions";
import { getCustomerProfile } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireUser("/dashboard/profile");
  const profile = await getCustomerProfile(user.id);
  if (!profile) notFound();
  const { user: account, profile: extra } = profile;

  return (
    <div>
      <PageHeader
        eyebrow="Your account"
        title="Profile & security"
        description="Keep your contact details current so quotations, travel documents and emergency updates reach you without delay."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.75fr)]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="personal-details" className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 id="personal-details" className="text-lg font-semibold tracking-tight text-foreground">Personal details</h2>
            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">Used to prefill your trip requests and contact you about bookings.</p>
            <div className="mt-5">
              <ProfileForm
                defaults={{
                  fullName: account.fullName,
                  phone: account.phone ?? "",
                  country: account.country ?? "",
                  bio: extra?.bio ?? "",
                  emergencyContactName: extra?.emergencyContactName ?? "",
                  emergencyContactPhone: extra?.emergencyContactPhone ?? "",
                }}
              />
            </div>
          </section>

          <section aria-labelledby="password-security" className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 id="password-security" className="text-lg font-semibold tracking-tight text-foreground">Password</h2>
            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">Choose a strong password you do not use elsewhere. Changing it signs out other devices.</p>
            <div className="mt-5">
              <ChangePasswordForm />
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-card border border-border bg-surface p-5 shadow-card">
            <h2 className="text-base font-semibold text-foreground">Profile photo</h2>
            <div className="mt-4">
              <AvatarUploadForm currentUrl={account.avatarUrl} fullName={account.fullName} />
            </div>
          </section>

          <section className="rounded-card border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-foreground">Account &amp; security</h2>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Email address</dt>
                <dd className="mt-0.5 break-all font-medium text-foreground">{account.email}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Member since</dt>
                <dd className="mt-0.5 font-medium text-foreground">{formatDate(account.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-foreground-muted">Email status</dt>
                <dd className="mt-1">
                  {account.emailVerifiedAt || user.emailVerifiedAt ? (
                    <Badge variant="success"><CheckCircle2 className="size-3" aria-hidden="true" /> Verified {formatDate(account.emailVerifiedAt ?? user.emailVerifiedAt)}</Badge>
                  ) : (
                    <Badge variant="warning"><MailWarning className="size-3" aria-hidden="true" /> Not verified</Badge>
                  )}
                </dd>
              </div>
            </dl>
            {!account.emailVerifiedAt && !user.emailVerifiedAt ? (
              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2.5 text-xs leading-relaxed text-foreground-muted">
                  Verify your email to secure booking updates and document access. Without a configured email provider,
                  use the development link shown after requesting a new email.
                </p>
                <ResendVerificationButton />
              </div>
            ) : null}
          </section>

          <section className="rounded-card border border-border bg-surface p-5 shadow-card">
            <h2 className="text-base font-semibold text-foreground">Session</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-foreground-muted">Signed in as {account.email}. Sessions expire after 30 days.</p>
            <form action={logoutAction} className="mt-3">
              <Button type="submit" variant="outline" className="w-full">
                <LogOut className="size-4" aria-hidden="true" /> Sign out
              </Button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}
