"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MessageSquareText } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { respondToQuotationAction } from "@/server/actions/customer-actions";

export function QuotationResponsePanel({
  quotationId,
  quotationVersion,
}: {
  quotationId: string;
  quotationVersion: number;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "changes" | "done">("idle");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<"accept" | "changes" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function respond(response: "accept" | "changes") {
    setError(null);
    if (response === "changes" && message.trim().length < 3) {
      setError("Tell us what you would like to change first.");
      return;
    }
    setPending(response);
    const result = await respondToQuotationAction({
      quotationId,
      response,
      message: response === "changes" ? message.trim() : undefined,
    });
    setPending(null);
    if (result.ok) {
      setSuccess(result.message ?? "Your response has been recorded.");
      setMode("done");
      router.refresh();
    } else {
      setError(result.error);
    }
  }

  if (mode === "done" && success) {
    return <Alert variant="success">{success}</Alert>;
  }

  return (
    <div className="space-y-3">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {mode === "changes" ? (
        <div className="space-y-3">
          <label htmlFor="quotation-changes" className="block text-sm font-medium text-foreground">
            What would you like us to change?
          </label>
          <Textarea
            id="quotation-changes"
            rows={4}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="For example: different hotel style, extra night, adjusted dates…"
            maxLength={1500}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => respond("changes")} disabled={pending !== null}>
              {pending === "changes" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <MessageSquareText className="size-4" aria-hidden="true" />}
              {pending === "changes" ? "Sending request…" : "Send change request"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setMode("idle")} disabled={pending !== null}>Cancel</Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button type="button" size="lg" onClick={() => respond("accept")} disabled={pending !== null} className="sm:flex-1">
              {pending === "accept" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}
              {pending === "accept" ? "Sending response…" : "Accept quotation"}
            </Button>
            <Button type="button" size="lg" variant="outline" onClick={() => { setError(null); setMode("changes"); }} disabled={pending !== null} className="sm:flex-1">
              Request changes
            </Button>
          </div>
          <p className="text-xs leading-relaxed text-foreground-muted">
            Accepting quotation v{quotationVersion} tells our team you are happy to proceed. It does not confirm the booking
            automatically — a specialist will review your acceptance and confirm the arrangements with you manually.
          </p>
        </>
      )}
    </div>
  );
}
