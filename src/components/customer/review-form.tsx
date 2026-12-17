"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Star } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { reviewSchema } from "@/lib/validation/schemas";
import { cn } from "@/lib/utils";
import { submitReviewAction } from "@/server/actions/customer-actions";

type ReviewValues = z.infer<typeof reviewSchema>;

export function ReviewForm({
  bookings,
}: {
  bookings: Array<{ id: string; reference: string; packageName: string | null; destinationName: string | null }>;
}) {
  const router = useRouter();
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReviewValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      bookingId: bookings[0]?.id ?? "",
      rating: 5,
      title: "",
      body: "",
    },
  });
  const rating = watch("rating");

  async function onSubmit(values: ReviewValues) {
    setResult(null);
    const response = await submitReviewAction(values);
    if (response.ok) {
      setResult({ ok: true, text: response.message ?? "Review submitted for moderation." });
      reset({ bookingId: "", rating: 5, title: "", body: "" });
      router.refresh();
    } else {
      setResult({ ok: false, text: response.error });
    }
  }

  if (result?.ok) {
    return (
      <div className="space-y-3">
        <Alert variant="success">{result.text}</Alert>
        <p className="text-sm text-foreground-muted">Once approved by our team, your review may appear on the trip page and homepage.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {result && !result.ok ? <Alert variant="danger">{result.text}</Alert> : null}
      <FormRow label="Which trip are you reviewing?" htmlFor="review-booking" error={errors.bookingId?.message} required>
        <Controller
          control={control}
          name="bookingId"
          render={({ field }) => (
            <SelectField
              id="review-booking"
              value={field.value ?? ""}
              onChange={field.onChange}
              invalid={Boolean(errors.bookingId)}
              ariaLabel="Which trip are you reviewing?"
              options={[
                { value: "", label: "Choose a completed trip" },
                ...bookings.map((booking) => ({
                  value: booking.id,
                  label: `${booking.packageName ?? "Custom trip"} · ${booking.destinationName ?? "—"} (${booking.reference})`,
                })),
              ]}
            />
          )}
        />
      </FormRow>

      <fieldset>
        <legend className="text-sm font-medium text-foreground">Your rating <span className="text-primary" aria-hidden="true">*</span></legend>
        <div className="mt-1.5 flex items-center gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setValue("rating", value, { shouldValidate: true })}
              aria-label={`${value} star${value === 1 ? "" : "s"}`}
              aria-pressed={rating === value}
              className="rounded-pill p-1.5 text-primary transition-colors hover:bg-primary-soft"
            >
              <Star className={cn("size-6", value <= rating ? "fill-current" : "opacity-30")} aria-hidden="true" />
            </button>
          ))}
          <span className="ml-1.5 text-sm text-foreground-muted">{rating} / 5</span>
        </div>
        {errors.rating ? <p className="mt-1 text-xs font-medium text-danger" role="alert">{errors.rating.message}</p> : null}
      </fieldset>

      <FormRow label="Review title" htmlFor="review-title" error={errors.title?.message} required>
        <Input id="review-title" {...register("title")} placeholder="A short summary of your trip" aria-invalid={Boolean(errors.title) || undefined} />
      </FormRow>
      <FormRow label="Your review" htmlFor="review-body" error={errors.body?.message} hint="What stood out? What should future travellers know?" required>
        <Textarea id="review-body" rows={5} {...register("body")} aria-invalid={Boolean(errors.body) || undefined} />
      </FormRow>

      <Button type="submit" size="lg" disabled={isSubmitting}>
        {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
        {isSubmitting ? "Submitting…" : "Submit review for moderation"}
      </Button>
    </form>
  );
}
