"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Send } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { supportReplySchema, supportTicketSchema } from "@/lib/validation/schemas";
import { createSupportTicketAction, replySupportTicketAction } from "@/server/actions/customer-actions";

const CATEGORY_LABELS: Record<string, string> = {
  booking: "A booking or quotation",
  documents: "Documents or travel details",
  trip: "Trip planning question",
  account: "Account or profile",
  general: "Something else",
};

type TicketValues = z.infer<typeof supportTicketSchema>;

export function SupportTicketForm({
  bookings,
}: {
  bookings: Array<{ id: string; reference: string; label: string }>;
}) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<TicketValues>({
    resolver: zodResolver(supportTicketSchema),
    defaultValues: { subject: "", category: "general", bookingId: "", message: "" },
  });

  async function onSubmit(values: TicketValues) {
    setFormError(null);
    const result = await createSupportTicketAction({
      subject: values.subject,
      category: values.category,
      bookingId: values.bookingId || undefined,
      message: values.message,
    });
    if (result.ok && result.data?.ticketId) {
      router.push(`/dashboard/support/${result.data.ticketId}?created=1`);
      return;
    }
    setFormError(result.ok ? "Your request was created, but we could not open it. Check your support list." : result.error);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {formError ? <Alert variant="danger">{formError}</Alert> : null}
      <FormRow label="Subject" htmlFor="ticket-subject" error={errors.subject?.message} required>
        <Input id="ticket-subject" {...register("subject")} placeholder="Briefly, what do you need help with?" aria-invalid={Boolean(errors.subject) || undefined} />
      </FormRow>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormRow label="Topic" htmlFor="ticket-category" error={errors.category?.message} required>
          <Controller
            control={control}
            name="category"
            render={({ field }) => (
              <SelectField
                id="ticket-category"
                value={field.value ?? ""}
                onChange={field.onChange}
                invalid={Boolean(errors.category)}
                ariaLabel="Topic"
                options={Object.entries(CATEGORY_LABELS).map(([value, label]) => ({ value, label }))}
              />
            )}
          />
        </FormRow>
        <FormRow label="Related booking" htmlFor="ticket-booking" error={errors.bookingId?.message} hint="Optional">
          <Controller
            control={control}
            name="bookingId"
            render={({ field }) => (
              <SelectField
                id="ticket-booking"
                value={field.value ?? ""}
                onChange={field.onChange}
                invalid={Boolean(errors.bookingId)}
                ariaLabel="Related booking"
                options={[
                  { value: "", label: "Not about a specific booking" },
                  ...bookings.map((booking) => ({ value: booking.id, label: `${booking.label} (${booking.reference})` })),
                ]}
              />
            )}
          />
        </FormRow>
      </div>
      <FormRow label="How can we help?" htmlFor="ticket-message" error={errors.message?.message} required>
        <Textarea id="ticket-message" rows={5} {...register("message")} aria-invalid={Boolean(errors.message) || undefined} placeholder="Share the details so our team can help quickly." />
      </FormRow>
      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        {isSubmitting ? "Sending request…" : "Send support request"}
      </Button>
    </form>
  );
}

export function SupportReplyForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = supportReplySchema.safeParse({ ticketId, message });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Write a message first.");
      return;
    }
    setPending(true);
    const result = await replySupportTicketAction(parsed.data);
    setPending(false);
    if (result.ok) {
      setMessage("");
      setSuccess(result.message ?? "Message sent.");
      router.refresh();
    } else {
      setError(result.error);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {success ? <Alert variant="success">{success}</Alert> : null}
      <FormRow label="Reply to our team" htmlFor="support-reply">
        <Textarea id="support-reply" rows={4} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Add more details or answer a question…" maxLength={3000} />
      </FormRow>
      <Button type="submit" disabled={pending}>
        {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        {pending ? "Sending…" : "Send reply"}
      </Button>
    </form>
  );
}
