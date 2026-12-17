"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { contactSchema } from "@/lib/validation/schemas";
import { submitContactAction } from "@/server/actions/public-actions";

type ContactValues = z.input<typeof contactSchema>;

export function ContactForm({
  destinations,
  defaultValues,
}: {
  destinations: Array<{ id: string; name: string; country: string }>;
  defaultValues?: Partial<ContactValues>;
}) {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      subject: "",
      message: "",
      destinationId: "",
      ...defaultValues,
    },
  });

  async function onSubmit(values: ContactValues) {
    setResult(null);
    const response = await submitContactAction({
      name: values.name,
      email: values.email,
      phone: values.phone ?? "",
      subject: values.subject,
      message: values.message,
      destinationId: values.destinationId ?? "",
    });
    if (response.ok) {
      setResult({ ok: true, text: response.message ?? "Message sent." });
      reset({ name: "", email: "", phone: "", subject: "", message: "", destinationId: "" });
    } else {
      setResult({ ok: false, text: response.error });
    }
  }

  if (result?.ok) {
    return (
      <div className="rounded-card border border-success/25 bg-success-soft p-6 text-center sm:p-8">
        <span className="mx-auto flex size-12 items-center justify-center rounded-pill bg-surface text-success">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h3 className="mt-4 text-xl font-semibold text-foreground">Message received</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-foreground-muted">{result.text}</p>
        <Button type="button" variant="outline" className="mt-5" onClick={() => setResult(null)}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {result && !result.ok ? <Alert variant="danger">{result.text}</Alert> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow label="Full name" htmlFor="contact-name" error={errors.name?.message} required>
          <Input id="contact-name" autoComplete="name" {...register("name")} aria-invalid={Boolean(errors.name) || undefined} />
        </FormRow>
        <FormRow label="Email address" htmlFor="contact-email" error={errors.email?.message} required>
          <Input
            id="contact-email"
            type="email"
            autoComplete="email"
            {...register("email")}
            aria-invalid={Boolean(errors.email) || undefined}
          />
        </FormRow>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow label="Phone number" htmlFor="contact-phone" error={errors.phone?.message} hint="Optional, include your country code.">
          <Input id="contact-phone" type="tel" autoComplete="tel" {...register("phone")} />
        </FormRow>
        <FormRow
          label="Destination of interest"
          htmlFor="contact-destination"
          error={errors.destinationId?.message}
          hint="Optional — helps us give a useful answer."
        >
          <SelectField
            id="contact-destination"
            value={watch("destinationId") ?? ""}
            onChange={(next) => setValue("destinationId", next, { shouldDirty: true, shouldTouch: true })}
            ariaLabel="Destination of interest"
            placeholder="Not sure yet"
            options={[
              { value: "", label: "Not sure yet" },
              ...destinations.map((destination) => ({ value: destination.id, label: `${destination.name}, ${destination.country}` })),
            ]}
          />
        </FormRow>
      </div>

      <FormRow label="Subject" htmlFor="contact-subject" error={errors.subject?.message} required>
        <Input id="contact-subject" {...register("subject")} aria-invalid={Boolean(errors.subject) || undefined} />
      </FormRow>

      <FormRow label="How can we help?" htmlFor="contact-message" error={errors.message?.message} required>
        <Textarea
          id="contact-message"
          rows={6}
          placeholder="Tell us about your travel dates, who is travelling and what you would like the trip to feel like."
          {...register("message")}
          aria-invalid={Boolean(errors.message) || undefined}
        />
      </FormRow>

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        {isSubmitting ? "Sending message…" : "Send message"}
      </Button>
    </form>
  );
}
