import { ArrowRight, HeartHandshake, MapPin, Users } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { ButtonLink } from "@/components/ui/button";
import { buildMetadata } from "@/lib/seo";
import { Reveal, RevealItem, RevealStagger } from "@/components/ui/reveal";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "About us",
  description: "Sacred Destination is a small travel team planning thoughtful, locally hosted journeys with honest advice and careful pacing.",
  path: "/about",
});

const VALUES = [
  {
    icon: MapPin,
    title: "Local first",
    body: "We plan with guides, hosts and family-run stays who live in the places we recommend. Their knowledge shapes every itinerary.",
  },
  {
    icon: Users,
    title: "Small by design",
    body: "Small groups and private departures mean fewer queues, quieter trails and room for the unexpected detour.",
  },
  {
    icon: HeartHandshake,
    title: "Honest about cost",
    body: "Clear estimates online, a detailed quotation before you commit, and no online payment until you have spoken with a real person.",
  },
];

export default function AboutPage() {
  return (
    <>
      <section className="page-shell pt-10 md:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <Reveal>
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.4rem]">
              We plan journeys the way we would take them ourselves
            </h1>
            <p className="mt-5 text-base leading-relaxed text-foreground-muted sm:text-lg">
              Sacred Destination began with a simple idea: travel is better when it is slower, more personal and planned
              by people who know the ground. We are a small team of trip designers, mountain guides and hosts across the
              Himalayas, Asia and Europe.
            </p>
            <p className="mt-4 text-base leading-relaxed text-foreground-muted">
              Every journey starts with a conversation — through our online planner or face to face — and every request
              is reviewed by a specialist before a quotation is sent. No algorithms, no pressure, no instant checkout.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/plan" size="lg">
                Plan your trip <ArrowRight className="size-4" aria-hidden="true" />
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary" size="lg" className="border border-border-strong">
                Contact our team
              </ButtonLink>
            </div>
          </Reveal>

          <Reveal delay={0.08} className="relative mx-auto aspect-[5/4] w-full max-w-xl">
            <div className="absolute right-0 top-0 h-[86%] w-[76%] overflow-hidden rounded-card bg-surface-muted shadow-card">
              <AppImage src="/images/seed/story-2.jpg" alt="A winding road through red desert mountains" fill priority sizes="(min-width: 1024px) 34vw, 80vw" className="object-cover" />
            </div>
            <div className="absolute bottom-0 left-0 aspect-[4/3] w-[48%] overflow-hidden rounded-card border-4 border-background bg-surface-muted shadow-floating">
              <AppImage src="/images/seed/story-1.jpg" alt="A traveller walking along a quiet old town street" fill sizes="(min-width: 1024px) 22vw, 45vw" className="object-cover" />
            </div>

          </Reveal>
        </div>
      </section>

      <section className="section-pad">
        <div className="page-shell">
          <Reveal>
          <div className="rounded-hero border border-border bg-surface p-6 shadow-card sm:p-10 lg:p-14">
            <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
              <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-surface-muted">
                <AppImage src="/images/seed/hero.jpg" alt="A hiker looking over a calm alpine lake toward forested mountains" fill sizes="(min-width: 1024px) 40vw, 90vw" className="object-cover" />
              </div>
              <div>
                <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Travel that gives more than it takes</h2>
                <div className="mt-5 space-y-4 text-base leading-relaxed text-foreground-muted">
                  <p>
                    We believe a good trip should leave you rested, curious and a little changed — and should be good for
                    the communities you visit. That means paying local partners fairly, travelling outside peak pressure,
                    respecting fragile places and choosing fewer, longer stays over rushed checklists.
                  </p>
                  <p>
                    When you send a request, a real person reads every detail. We check dates, seasonal conditions and
                    group fit, then write back with honest advice. If a trip is not right for you, we will say so.
                  </p>
                </div>

              </div>
            </div>
          </div>
          </Reveal>
        </div>
      </section>

      <section className="pb-16 md:pb-24">
        <div className="page-shell">
          <Reveal>
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Three things we will not compromise on</h2>
          </div>
          </Reveal>
          <RevealStagger className="mt-10 grid gap-8 md:grid-cols-3">
            {VALUES.map((value) => (
              <RevealItem key={value.title}>
                <span className="flex size-12 items-center justify-center rounded-pill bg-primary-soft text-primary">
                  <value.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-xl font-semibold tracking-tight text-foreground">{value.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-foreground-muted">{value.body}</p>
              </RevealItem>
            ))}
          </RevealStagger>
        </div>
      </section>

      <section className="page-shell pb-20 md:pb-28">
        <Reveal>
        <div className="rounded-hero border border-border bg-surface-inverse px-6 py-12 text-center sm:px-10 sm:py-16">
          <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-foreground-inverse sm:text-4xl">
            Tell us where you dream of going
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-foreground-inverse/75 sm:text-base">
            Configure a journey online for a clear estimate, or write to us with a rough idea. We will help you shape the
            rest and send a detailed quotation.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/plan" size="lg">Plan your trip <ArrowRight className="size-4" aria-hidden="true" /></ButtonLink>
            <ButtonLink href="/contact" variant="outline" size="lg" className="border-foreground-inverse/30 text-foreground-inverse hover:bg-foreground-inverse/10">
              Contact the team
            </ButtonLink>
          </div>
        </div>
        </Reveal>
      </section>
    </>
  );
}
