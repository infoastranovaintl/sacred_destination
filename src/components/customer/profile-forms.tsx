"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, MailCheck, Upload } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { COUNTRIES } from "@/lib/constants";
import { changePasswordSchema, profileSchema } from "@/lib/validation/schemas";
import { initials } from "@/lib/utils";
import {
  changePasswordAction,
  resendVerificationAction,
  updateAvatarAction,
  updateProfileAction,
} from "@/server/actions/auth-actions";

type ProfileValues = z.infer<typeof profileSchema>;
type PasswordValues = z.infer<typeof changePasswordSchema>;

export function ProfileForm({
  defaults,
}: {
  defaults: {
    fullName: string;
    phone: string;
    country: string;
    bio: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
  };
}) {
  const router = useRouter();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });

  async function onSubmit(values: ProfileValues) {
    setResult(null);
    const response = await updateProfileAction({
      fullName: values.fullName,
      phone: values.phone ?? "",
      country: values.country ?? "",
      bio: values.bio ?? "",
      emergencyContactName: values.emergencyContactName ?? "",
      emergencyContactPhone: values.emergencyContactPhone ?? "",
    });
    if (response.ok) {
      setResult({ ok: true, text: response.message ?? "Profile updated." });
      router.refresh();
    } else {
      setResult({ ok: false, text: response.error });
    }
  }

  const countryOptions = Array.from(new Set([defaults.country, ...COUNTRIES].filter(Boolean)));

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {result ? <Alert variant={result.ok ? "success" : "danger"}>{result.text}</Alert> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow label="Full name" htmlFor="profile-name" error={errors.fullName?.message} required>
          <Input id="profile-name" autoComplete="name" {...register("fullName")} aria-invalid={Boolean(errors.fullName) || undefined} />
        </FormRow>
        <FormRow label="Phone number" htmlFor="profile-phone" error={errors.phone?.message}>
          <Input id="profile-phone" type="tel" autoComplete="tel" {...register("phone")} />
        </FormRow>
      </div>
      <FormRow label="Country of residence" htmlFor="profile-country" error={errors.country?.message}>
        <Controller
          control={control}
          name="country"
          render={({ field }) => (
            <SelectField
              id="profile-country"
              value={field.value ?? ""}
              onChange={field.onChange}
              invalid={Boolean(errors.country)}
              ariaLabel="Country of residence"
              options={[
                { value: "", label: "Not specified" },
                ...countryOptions.map((country) => ({ value: country, label: country })),
              ]}
            />
          )}
        />
      </FormRow>
      <FormRow label="About you" htmlFor="profile-bio" error={errors.bio?.message} hint="Help our travel specialists plan better — travel style, interests, pace.">
        <Textarea id="profile-bio" rows={3} {...register("bio")} maxLength={600} />
      </FormRow>
      <fieldset>
        <legend className="text-sm font-semibold text-foreground">Emergency contact</legend>
        <p className="mt-0.5 text-xs text-foreground-muted">Someone we can call while you are travelling, if needed.</p>
        <div className="mt-3 grid gap-5 sm:grid-cols-2">
          <FormRow label="Contact name" htmlFor="profile-emergency-name" error={errors.emergencyContactName?.message}>
            <Input id="profile-emergency-name" autoComplete="off" {...register("emergencyContactName")} />
          </FormRow>
          <FormRow label="Contact phone" htmlFor="profile-emergency-phone" error={errors.emergencyContactPhone?.message}>
            <Input id="profile-emergency-phone" type="tel" autoComplete="off" {...register("emergencyContactPhone")} />
          </FormRow>
        </div>
      </fieldset>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Saving…" : "Save changes"}
      </Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: PasswordValues) {
    setResult(null);
    const response = await changePasswordAction(values);
    if (response.ok) {
      setResult({ ok: true, text: response.message ?? "Password updated." });
      reset({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } else {
      setResult({ ok: false, text: response.error });
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {result ? <Alert variant={result.ok ? "success" : "danger"}>{result.text}</Alert> : null}
      <FormRow label="Current password" htmlFor="password-current" error={errors.currentPassword?.message} required>
        <Input id="password-current" type="password" autoComplete="current-password" {...register("currentPassword")} aria-invalid={Boolean(errors.currentPassword) || undefined} />
      </FormRow>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow label="New password" htmlFor="password-new" error={errors.newPassword?.message} hint="At least 8 characters with a letter and a number." required>
          <Input id="password-new" type="password" autoComplete="new-password" {...register("newPassword")} aria-invalid={Boolean(errors.newPassword) || undefined} />
        </FormRow>
        <FormRow label="Confirm new password" htmlFor="password-confirm" error={errors.confirmPassword?.message} required>
          <Input id="password-confirm" type="password" autoComplete="new-password" {...register("confirmPassword")} aria-invalid={Boolean(errors.confirmPassword) || undefined} />
        </FormRow>
      </div>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Updating…" : "Update password"}
      </Button>
    </form>
  );
}

export function ResendVerificationButton() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; url?: string } | null>(null);
  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          setResult(null);
          const response = await resendVerificationAction();
          setPending(false);
          if (response.ok) setResult({ ok: true, text: response.message ?? "Verification email prepared.", url: response.data?.verifyUrl });
          else setResult({ ok: false, text: response.error });
        }}
      >
        {pending ? <Loader2 className="size-3.5 animate-spin" aria-hidden="true" /> : <MailCheck className="size-4" aria-hidden="true" />}
        {pending ? "Preparing…" : "Resend verification email"}
      </Button>
      {result ? (
        <div className="space-y-2">
          <Alert variant={result.ok ? "info" : "danger"}>{result.text}</Alert>
          {result.url ? (
            <a href={result.url} className="text-sm font-semibold text-primary underline underline-offset-4">Open verification link (development)</a>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function AvatarUploadForm({ currentUrl, fullName }: { currentUrl: string | null; fullName: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    if (!file) {
      setResult({ ok: false, text: "Choose an image first." });
      return;
    }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setResult({ ok: false, text: "Use a PNG, JPEG or WebP image." });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setResult({ ok: false, text: "Choose an image smaller than 5 MB." });
      return;
    }
    setPending(true);
    const formData = new FormData();
    formData.append("avatar", file);
    const response = await updateAvatarAction(formData);
    setPending(false);
    if (response.ok) {
      setResult({ ok: true, text: response.message ?? "Profile photo updated." });
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      router.refresh();
    } else {
      setResult({ ok: false, text: response.error });
    }
  }

  return (
    <form onSubmit={handleUpload} className="space-y-4">
      <div className="flex items-center gap-4">
        {currentUrl ? (
          <span className="relative size-20 shrink-0 overflow-hidden rounded-pill bg-surface-muted">
            <AppImage src={currentUrl} alt={`Profile photo of ${fullName}`} fill sizes="80px" className="object-cover" />
          </span>
        ) : (
          <span className="flex size-20 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-xl font-semibold text-primary">
            {initials(fullName)}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground">{fullName}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">PNG, JPEG or WebP, up to 5 MB. Stored in your media library.</p>
        </div>
      </div>
      <div>
        <label htmlFor="avatar-file" className="block text-sm font-medium text-foreground">Choose a new photo</label>
        <input
          ref={inputRef}
          id="avatar-file"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="mt-1.5 block w-full cursor-pointer rounded-field border border-border bg-background text-sm text-foreground-muted file:mr-3 file:cursor-pointer file:rounded-pill file:border-0 file:bg-primary-soft file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-primary hover:file:bg-primary hover:file:text-primary-foreground"
        />
      </div>
      {result ? <Alert variant={result.ok ? "success" : "danger"}>{result.text}</Alert> : null}
      <Button type="submit" disabled={pending || !file}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
        {pending ? "Uploading…" : "Upload photo"}
      </Button>
      {result?.ok ? <span className="sr-only"><Check aria-hidden="true" /></span> : null}
    </form>
  );
}
