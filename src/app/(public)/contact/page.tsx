import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/forms/contact-form";
import { Reveal } from "@/components/ui/reveal";
import { getCurrentUser } from "@/lib/auth/session";
import { buildMetadata } from "@/lib/seo";
import { getPublishedDestinationsForSelect } from "@/server/repositories/content-repository";
import { getSiteSettings } from "@/server/services/settings-service";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Contact us",
  description: "Ask the Sacred Destination travel team about a destination, a custom trip or an existing booking request.",
  path: "/contact",
});

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ destination?: string | string[] }>;
}) {
  const sp = await searchParams;
  const requested = typeof sp.destination === "string" ? sp.destination : undefined;
  const [settings, destinations, user] = await Promise.all([
    getSiteSettings(),
    getPublishedDestinationsForSelect(),
    getCurrentUser(),
  ]);
  const destinationId = destinations.find((item) => item.id === requested)?.id ?? "";

  return (
    <div className="page-shell py-10 md:py-16">
      <Reveal>
        <div className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Let&apos;s plan something worth remembering
          </h1>
          <p className="mt-4 text-base leading-relaxed text-foreground-muted">
            Questions about a destination, a custom itinerary or an existing request? Send us a note and a travel specialist
            will reply by email — usually within one business day.
          </p>
        </div>
      </Reveal>

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-12">
        <Reveal className="space-y-5">
          <div className="rounded-card border border-border bg-surface p-6 shadow-card">
            <h2 className="text-base font-semibold text-foreground">Talk to a travel planner</h2>
            <ul className="mt-5 space-y-4 text-sm">
              <li className="flex gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-foreground-muted">Office</p>
                  <p className="mt-0.5 leading-relaxed text-foreground">{settings.contactAddress}</p>
                </div>
              </li>
              <li className="flex gap-3">
                <Mail className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-foreground-muted">Email</p>
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="mt-0.5 block break-all text-foreground underline-offset-4 hover:text-primary hover:underline"
                  >
                    {settings.contactEmail}
                  </a>
                </div>
              </li>
              <li className="flex gap-3">
                <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-foreground-muted">Phone</p>
                  <a
                    href={`tel:${settings.contactPhone.replace(/[^+\d]/g, "")}`}
                    className="mt-0.5 block text-foreground underline-offset-4 hover:text-primary hover:underline"
                  >
                    {settings.contactPhone}
                  </a>
                </div>
              </li>
              <li className="flex gap-3">
                <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-foreground-muted">Office hours</p>
                  <p className="mt-0.5 leading-relaxed text-foreground">Sunday–Friday, 9:00–18:00 (NPT)</p>
                </div>
              </li>
            </ul>
          </div>
          <div className="rounded-card border border-border bg-surface-muted p-6 text-sm leading-relaxed text-foreground-muted">
            <p className="font-semibold text-foreground">Ready to choose dates and options?</p>
            <p className="mt-1.5">
              Our trip planner shows a live estimate in USD or NPR and sends a booking request straight to our team — with
              no online payment.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.06}>
          <section
            className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-8"
            aria-labelledby="contact-form-heading"
          >
            <h2 id="contact-form-heading" className="text-xl font-semibold tracking-tight text-foreground">
              Send a message
            </h2>
            <p className="mt-1.5 text-sm text-foreground-muted">
              Fields marked with <span className="text-primary">*</span> are required.
            </p>
            <div className="mt-6">
              <ContactForm
                destinations={destinations}
                defaultValues={{
                  name: user?.fullName ?? "",
                  email: user?.email ?? "",
                  phone: user?.phone ?? "",
                  destinationId,
                }}
              />
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
