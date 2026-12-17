import { CheckCircle2, Clock3, FileText, Mail } from "lucide-react";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/ui/button";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Booking request received",
  description: "Your Sacred Destination booking request has been received and is awaiting review by our travel team.",
  path: "/booking/confirmation",
  noIndex: true,
});

export default async function BookingConfirmationPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const safeReference = decodeURIComponent(reference).trim();
  if (!/^[A-Z0-9-]{6,32}$/i.test(safeReference)) notFound();
  const shown = safeReference.toUpperCase();

  return (
    <div className="page-shell py-14 md:py-20">
      <div className="mx-auto max-w-2xl rounded-hero border border-border bg-surface p-6 text-center shadow-card sm:p-10">
        <span className="mx-auto flex size-14 items-center justify-center rounded-pill bg-success-soft text-success">
          <CheckCircle2 className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Thank you — your trip request is with our team</h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-foreground-muted">
          This is a booking request, not a confirmed booking, and no payment has been taken. A travel specialist will
          review your dates, travellers and options, then send a quotation.
        </p>

        <div className="mx-auto mt-6 inline-flex flex-col items-center rounded-card border border-border bg-surface-muted px-6 py-4">
          <span className="text-xs font-medium text-foreground-muted">Your reference number</span>
          <span className="mt-1 text-2xl font-bold tracking-wide text-foreground">{shown}</span>
        </div>

        <ol className="mt-8 space-y-4 text-left">
          {[
            { icon: <FileText className="size-4" aria-hidden="true" />, title: "We review your request", text: "Our team checks availability, dates and the details you shared. We may contact you if anything needs clarifying." },
            { icon: <CheckCircle2 className="size-4" aria-hidden="true" />, title: "You receive a quotation", text: "We send a detailed quotation for review. You can accept it or ask for changes from your dashboard." },
            { icon: <Clock3 className="size-4" aria-hidden="true" />, title: "We confirm manually", text: "Only after you respond and our team confirms the arrangements is your booking marked as Confirmed." },
          ].map((item, index) => (
            <li key={item.title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-primary">{item.icon}</span>
              <div>
                <p className="text-sm font-semibold text-foreground">{index + 1}. {item.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-foreground-muted">{item.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <ButtonLink href={`/login?next=${encodeURIComponent(`/booking/confirmation/${shown}`)}`}>
            <Mail className="size-4" aria-hidden="true" /> Sign in to track this request
          </ButtonLink>
          <ButtonLink href="/destinations" variant="outline">Browse destinations</ButtonLink>
        </div>
        <p className="mt-5 text-xs leading-relaxed text-foreground-muted">
          Keep your reference number safe. If you used an email that already has a Sacred Destination account, this
          request will appear in your dashboard after you sign in. Email delivery is recorded by our system and is only
          sent when an email provider is configured.
        </p>
      </div>
    </div>
  );
}
