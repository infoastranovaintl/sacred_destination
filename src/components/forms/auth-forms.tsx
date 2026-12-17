"use client";

import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button, ButtonLink } from "@/components/ui/button";
import { FormRow, Input } from "@/components/ui/input";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/schemas";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/server/actions/auth-actions";

function PasswordField({
  id,
  label,
  autoComplete,
  error,
  hint,
  registration,
}: {
  id: string;
  label: string;
  autoComplete: string;
  error?: string;
  hint?: string;
  registration: ReturnType<ReturnType<typeof useForm<{ password: string }>>["register"]> | object;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <FormRow label={label} htmlFor={id} error={error} hint={hint} required>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          className="pr-12"
          aria-invalid={Boolean(error) || undefined}
          {...registration}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-1.5 top-1/2 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-pill text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
        </button>
      </div>
    </FormRow>
  );
}

export function LoginForm({ next, reset, verified }: { next?: string; reset?: boolean; verified?: boolean }) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: z.infer<typeof loginSchema>) {
    setFormError(null);
    const result = await loginAction({ ...values, next });
    if (result && !result.ok) setFormError(result.error);
  }

  const registerLink = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <div>
      <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">Sign in to your account</h1>
      <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
        One sign-in for travellers, booking specialists, managers and administrators. We take you to the right dashboard
        automatically.
      </p>

      <div className="mt-6 space-y-3">
        {reset ? <Alert variant="success">Your password has been updated. Sign in with your new password.</Alert> : null}
        {verified ? <Alert variant="success">Your email address is verified. Sign in to continue.</Alert> : null}
        {formError ? <Alert variant="danger">{formError}</Alert> : null}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        <FormRow label="Email address" htmlFor="login-email" error={errors.email?.message} required>
          <Input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} aria-invalid={Boolean(errors.email) || undefined} />
        </FormRow>
        <div>
          <PasswordField id="login-password" label="Password" autoComplete="current-password" error={errors.password?.message} registration={register("password")} />
          <div className="mt-1.5 text-right">
            <Link href="/forgot-password" className="text-xs font-medium text-primary underline-offset-4 hover:underline">Forgot your password?</Link>
          </div>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-muted">
        New to Sacred Destination?{" "}
        <Link href={registerLink} className="font-semibold text-primary underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </div>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const [devVerify, setDevVerify] = useState<{ url?: string; message?: string } | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", phone: "", country: "", password: "", confirmPassword: "" },
  });

  async function onSubmit(values: z.infer<typeof registerSchema>) {
    setFormError(null);
    const result = await registerAction({
      fullName: values.fullName,
      email: values.email,
      phone: values.phone ?? "",
      country: values.country ?? "",
      password: values.password,
      confirmPassword: values.confirmPassword,
    });
    if (result && !result.ok) {
      setFormError(result.error);
      return;
    }
    if (result?.ok && result.data?.verifyUrl) {
      setDevVerify({ url: result.data.verifyUrl, message: result.message });
    }
  }

  if (devVerify) {
    return (
      <div className="rounded-panel border border-border bg-surface p-6 shadow-card sm:p-8">
        <span className="flex size-12 items-center justify-center rounded-pill bg-success-soft text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">Account created</h1>
        <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
          {devVerify.message ?? "Your account is ready."} You are already signed in.
        </p>
        <div className="mt-5 space-y-3">
          <Alert variant="info">
            Email delivery is not configured in this environment (RESEND_API_KEY is missing), so the verification email
            was recorded as skipped instead of sent.
          </Alert>
          {devVerify.url ? (
            <ButtonLink href={devVerify.url} className="w-full" size="lg">Verify email now (development link)</ButtonLink>
          ) : null}
          <ButtonLink href="/dashboard" variant="outline" className="w-full" size="lg">Continue to dashboard</ButtonLink>
        </div>
      </div>
    );
  }

  const loginLink = next ? `/login?next=${encodeURIComponent(next)}` : "/login";

  return (
    <div>
      <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">Create your travel account</h1>
      <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
        Save destinations, send trip requests and follow every quotation and document in one place.
      </p>

      {formError ? <Alert variant="danger" className="mt-5">{formError}</Alert> : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        <FormRow label="Full name" htmlFor="register-name" error={errors.fullName?.message} required>
          <Input id="register-name" autoComplete="name" {...register("fullName")} aria-invalid={Boolean(errors.fullName) || undefined} />
        </FormRow>
        <FormRow label="Email address" htmlFor="register-email" error={errors.email?.message} required>
          <Input id="register-email" type="email" autoComplete="email" placeholder="you@example.com" {...register("email")} aria-invalid={Boolean(errors.email) || undefined} />
        </FormRow>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormRow label="Phone" htmlFor="register-phone" error={errors.phone?.message} hint="Optional">
            <Input id="register-phone" type="tel" autoComplete="tel" {...register("phone")} />
          </FormRow>
          <FormRow label="Country" htmlFor="register-country" error={errors.country?.message} hint="Optional">
            <Input id="register-country" autoComplete="country-name" {...register("country")} />
          </FormRow>
        </div>
        <PasswordField id="register-password" label="Password" autoComplete="new-password" error={errors.password?.message} hint="At least 8 characters, including a letter and a number." registration={register("password")} />
        <PasswordField id="register-confirm" label="Confirm password" autoComplete="new-password" error={errors.confirmPassword?.message} registration={register("confirmPassword")} />
        <p className="text-xs leading-relaxed text-foreground-muted">
          By creating an account you agree to our{" "}
          <Link href="/legal/terms-of-service" className="font-medium text-primary underline-offset-4 hover:underline">Terms of Service</Link>{" "}
          and{" "}
          <Link href="/legal/privacy-policy" className="font-medium text-primary underline-offset-4 hover:underline">Privacy Policy</Link>.
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-muted">
        Already have an account?{" "}
        <Link href={loginLink} className="font-semibold text-primary underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const [formError, setFormError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; resetUrl?: string } | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: z.infer<typeof forgotPasswordSchema>) {
    setFormError(null);
    const response = await forgotPasswordAction(values);
    if (response.ok) {
      setResult({ message: response.message ?? "Check your email for reset instructions.", resetUrl: response.data?.resetUrl });
    } else {
      setFormError(response.error);
    }
  }

  return (
    <div>
      <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">Forgot your password?</h1>
      <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
        Enter your account email and we will prepare a secure link to choose a new password. The link expires after one
        hour.
      </p>

      {formError ? <Alert variant="danger" className="mt-5">{formError}</Alert> : null}
      {result ? (
        <div className="mt-5 space-y-3">
          <Alert variant="success">{result.message}</Alert>
          {result.resetUrl ? (
            <>
              <Alert variant="info">
                Email delivery is not configured in this environment, so the reset email was recorded as skipped. Use the
                development link below.
              </Alert>
              <ButtonLink href={result.resetUrl} className="w-full" size="lg">Open reset link (development)</ButtonLink>
            </>
          ) : null}
        </div>
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        <FormRow label="Email address" htmlFor="forgot-email" error={errors.email?.message} required>
          <Input id="forgot-email" type="email" autoComplete="email" {...register("email")} aria-invalid={Boolean(errors.email) || undefined} />
        </FormRow>
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Preparing reset…" : "Send reset instructions"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-muted">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Back to sign in</Link>
      </p>
    </div>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof resetPasswordSchema>>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });

  async function onSubmit(values: z.infer<typeof resetPasswordSchema>) {
    setFormError(null);
    const result = await resetPasswordAction({ ...values, token });
    if (result && !result.ok) setFormError(result.error);
  }

  return (
    <div>
      <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground">Choose a new password</h1>
      <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
        Use at least 8 characters with a letter and a number. For security, all other sessions will be signed out.
      </p>

      {formError ? <Alert variant="danger" className="mt-5">{formError}</Alert> : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        <input type="hidden" {...register("token")} />
        <PasswordField id="reset-password" label="New password" autoComplete="new-password" error={errors.password?.message} registration={register("password")} hint="At least 8 characters, including a letter and a number." />
        <PasswordField id="reset-confirm" label="Confirm new password" autoComplete="new-password" error={errors.confirmPassword?.message} registration={register("confirmPassword")} />
        <Button type="submit" size="lg" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {isSubmitting ? "Updating password…" : "Update password"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-foreground-muted">
        <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Back to sign in</Link>
      </p>
    </div>
  );
}
