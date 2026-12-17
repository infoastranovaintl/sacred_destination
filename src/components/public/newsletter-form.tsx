"use client";

import { useState, useTransition } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { subscribeNewsletterAction } from "@/server/actions/newsletter-actions";

export function NewsletterForm({ variant = "light" }: { variant?: "light" | "footer" }) {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await subscribeNewsletterAction({ email });
      if (result.ok) {
        setMessage({ ok: true, text: result.message ?? "You are on the list." });
        setEmail("");
      } else {
        setMessage({ ok: false, text: result.error });
      }
    });
  }

  const isFooter = variant === "footer";

  return (
    <form onSubmit={submit} className="w-full" noValidate>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor={isFooter ? "footer-newsletter-email" : "newsletter-email"} className="sr-only">
          Email address
        </label>
        <Input
          id={isFooter ? "footer-newsletter-email" : "newsletter-email"}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          aria-invalid={message && !message.ok ? true : undefined}
          className={isFooter ? "border-white/15 bg-white/10 text-on-image placeholder:text-on-image-muted focus:border-white/40 focus:ring-white/15" : ""}
        />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-pill bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          Subscribe
          {!pending ? <ArrowRight className="size-4" aria-hidden="true" /> : null}
        </button>
      </div>
      {message ? (
        <p role="status" className={`mt-2 flex items-start gap-1.5 text-xs leading-relaxed ${message.ok ? (isFooter ? "text-on-image" : "text-success") : "text-danger"}`}>
          {message.ok ? <Check className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" /> : null}
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
