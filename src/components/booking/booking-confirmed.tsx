"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  FileCheck2,
  Home,
  Loader2,
  Mail,
  MapPin,
  Plane,
  Users,
} from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type BookingConfirmationDetails = {
  reference: string;
  trackingUrl: string;
  signedIn: boolean;
  destinationName: string;
  destinationCountry: string;
  packageName: string;
  dateLabel: string;
  travellersLabel: string;
  leadName: string;
  leadEmail: string;
  estimatedTotal: string;
  currency: string;
  isCustomQuote: boolean;
};

const STAGE_COPY = [
  { title: "Sending your request", hint: "Securing your reference and details." },
  { title: "Mapping your route", hint: "Linking your journey from Kathmandu." },
  { title: "Notifying our travel team", hint: "A specialist will pick this up shortly." },
] as const;

export function BookingConfirmed({
  details,
  onPlanAnother,
}: {
  details: BookingConfirmationDetails;
  onPlanAnother: () => void;
}) {
  const [animationDone, setAnimationDone] = useState(false);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:gap-8">
      <aside className="lg:sticky lg:top-24">
        <AnimatePresence mode="wait" initial={false}>
          {animationDone ? (
            <motion.div
              key="details"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
              className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-success-soft text-success">
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-subtle">Request received</p>
                  <p className="mt-0.5 text-lg font-bold tracking-tight text-foreground">
                    {details.reference}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-card border border-border">
                <DetailRow
                  icon={MapPin}
                  label="Destination"
                  value={`${details.destinationName}, ${details.destinationCountry}`}
                />
                <DetailRow icon={Plane} label="Trip" value={details.packageName} />
                <DetailRow icon={CalendarDays} label="Dates" value={details.dateLabel} />
                <DetailRow icon={Users} label="Travellers" value={details.travellersLabel} />
                <DetailRow
                  icon={Mail}
                  label="Lead traveller"
                  value={
                    <>
                      <span className="block">{details.leadName || "—"}</span>
                      <span className="mt-0.5 block truncate text-xs font-normal text-foreground-muted">{details.leadEmail}</span>
                    </>
                  }
                />
                <DetailRow
                  icon={CircleDollarSign}
                  label={details.isCustomQuote ? "Quotation" : "Estimated total"}
                  value={details.isCustomQuote ? "Quoted by our team after review" : `${details.estimatedTotal} ${details.currency}`}
                  last
                />
              </div>

              <div className="mt-4 flex items-start gap-2.5 rounded-card bg-surface-muted px-4 py-3.5 text-xs leading-relaxed text-foreground-muted">
                <Clock3 className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  This is a booking request, not a confirmed booking. No payment has been taken — our team will review
                  and email your quotation to <strong className="font-semibold text-foreground">{details.leadEmail || "you"}</strong>.
                </span>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="animation"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden rounded-panel border border-border bg-surface shadow-card"
            >
              <BookingAutoPlay reference={details.reference} destinationCountry={details.destinationCountry} onComplete={() => setAnimationDone(true)} />
            </motion.div>
          )}
        </AnimatePresence>
      </aside>

      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-foreground-subtle">Booking request sent</p>
        <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Your journey request is with our travel team
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-foreground-muted">
          Thank you, {details.leadName || "traveller"}. We have logged your request for{" "}
          <strong className="font-semibold text-foreground">{details.destinationName}</strong> under reference{" "}
          <strong className="font-semibold text-foreground">{details.reference}</strong>. A specialist will review every
          detail and send a personal quotation — no payment is needed yet.
        </p>

        <div className="mt-8 rounded-panel border border-border bg-surface p-5 shadow-card sm:p-6">
          <h2 className="text-base font-semibold text-foreground">What happens next</h2>
          <ol className="mt-4 space-y-4">
            {[
              {
                title: "We review your request",
                text: "Our travel team checks dates, availability and the preferences you shared.",
                icon: FileCheck2,
              },
              {
                title: "You receive a quotation",
                text: `A detailed quotation will arrive by email at ${details.leadEmail || "your inbox"}.`,
                icon: Mail,
              },
              {
                title: "We refine and confirm",
                text: "Reply with any changes you would like. Once everything feels right, we hold your places.",
                icon: Check,
              },
            ].map((item, index) => {
              const Icon = item.icon;
              return (
                <li key={item.title} className="flex items-start gap-3.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-pill bg-primary-soft text-primary">
                    <Icon className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 pt-0.5">
                    <p className="text-sm font-semibold text-foreground">
                      <span className="mr-1.5 text-xs font-semibold text-foreground-subtle">0{index + 1}</span>
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-foreground-muted">{item.text}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <ButtonLink href={details.trackingUrl} size="lg">
            {details.signedIn ? "Open my booking" : "Track this request"}
            <ArrowRight className="size-4" aria-hidden="true" />
          </ButtonLink>
          <Button type="button" variant="outline" size="lg" onClick={onPlanAnother}>
            Plan another journey
          </Button>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-pill px-3 py-2 text-sm font-medium text-foreground-muted transition-colors hover:text-foreground"
          >
            <Home className="size-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
  last = false,
}: {
  icon: typeof MapPin;
  label: string;
  value: React.ReactNode;
  last?: boolean;
}) {
  return (
    <div className={cn("flex items-start gap-3 p-4", !last && "border-b border-border")}>
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-field bg-surface-muted text-foreground-muted">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-subtle">{label}</p>
        <div className="mt-0.5 text-sm font-medium text-foreground">{value}</div>
      </div>
    </div>
  );
}

const CURVE = {
  x0: 46,
  y0: 304,
  cx: 148,
  cy: 74,
  x2: 282,
  y2: 132,
};

function pointOnCurve(t: number) {
  const inv = 1 - t;
  const x = inv * inv * CURVE.x0 + 2 * inv * t * CURVE.cx + t * t * CURVE.x2;
  const y = inv * inv * CURVE.y0 + 2 * inv * t * CURVE.cy + t * t * CURVE.y2;
  const dx = 2 * inv * (CURVE.cx - CURVE.x0) + 2 * t * (CURVE.x2 - CURVE.cx);
  const dy = 2 * inv * (CURVE.cy - CURVE.y0) + 2 * t * (CURVE.y2 - CURVE.cy);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function BookingAutoPlay({
  reference,
  destinationCountry,
  onComplete,
}: {
  reference: string;
  destinationCountry: string;
  onComplete: () => void;
}) {
  const [stage, setStage] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const routeRef = useRef<SVGPathElement>(null);
  const planeRef = useRef<SVGGElement>(null);
  const pinRef = useRef<SVGGElement>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const finish = () => {
      if (doneRef.current) return;
      doneRef.current = true;
      setStage(2);
      onCompleteRef.current();
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timer = window.setTimeout(finish, 350);
      return () => window.clearTimeout(timer);
    }

    const route = routeRef.current;
    const plane = planeRef.current;
    const pin = pinRef.current;
    if (!route || !plane) return;

    const length = route.getTotalLength();
    const state = { t: 0 };
    const drawPlane = () => {
      const point = pointOnCurve(state.t);
      plane.setAttribute("transform", `translate(${point.x} ${point.y}) rotate(${point.angle})`);
    };

    const ctx = gsap.context(() => {
      gsap.set(route, { strokeDasharray: length, strokeDashoffset: length, opacity: 1 });
      gsap.set(plane, { opacity: 1 });
      if (pin) gsap.set(pin, { scale: 0, opacity: 0, transformOrigin: "50% 50%", x: CURVE.x2, y: CURVE.y2 });
      drawPlane();

      const timeline = gsap.timeline({
        defaults: { ease: "power2.out" },
        onComplete: finish,
      });
      timeline
        .call(() => setStage(0))
        .to(route, { strokeDashoffset: 0, duration: 1.9, ease: "power1.inOut" }, 0.15)
        .to(state, { t: 1, duration: 1.9, ease: "power1.inOut", onUpdate: drawPlane }, 0.15)
        .call(() => setStage(1), [], 0.45)
        .call(() => setStage(2), [], 1.85)
        .to(plane, { opacity: 0, duration: 0.25 }, 2.02)
        .to(pin, { scale: 1, opacity: 1, duration: 0.45, ease: "back.out(2)" }, 2.0)
        .to({}, { duration: 0.55 });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="flex flex-col">
      <div className="relative overflow-hidden bg-[#F4F8F9]">
        <svg viewBox="0 0 328 360" className="h-auto w-full" aria-hidden="true">
          <defs>
            <pattern id="confirmGrid" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#D6E3E8" strokeWidth="0.6" />
            </pattern>
            <linearGradient id="confirmFade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F4F8F9" stopOpacity="0" />
              <stop offset="100%" stopColor="#F4F8F9" stopOpacity="1" />
            </linearGradient>
          </defs>
          <rect width="328" height="360" fill="url(#confirmGrid)" />
          <circle cx="46" cy="304" r="22" fill="#E3F0F1" />
          <circle cx="46" cy="304" r="4.5" fill="#102A35" />
          <circle cx="46" cy="304" r="10" fill="none" stroke="#102A35" strokeWidth="1" opacity="0.25" />
          <text x="64" y="308" fontSize="10" fontWeight="600" fill="#556973">
            Kathmandu
          </text>

          <path
            ref={routeRef}
            d={`M ${CURVE.x0} ${CURVE.y0} Q ${CURVE.cx} ${CURVE.cy} ${CURVE.x2} ${CURVE.y2}`}
            fill="none"
            stroke="#C94352"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="2 6"
          />

          <g ref={pinRef}>
            <circle cx="0" cy="0" r="20" fill="#FBE9EB" />
            <circle cx="0" cy="0" r="10" fill="#C94352" />
            <circle cx="0" cy="0" r="3.2" fill="#FFFFFF" />
          </g>
          <text x="208" y="168" fontSize="10" fontWeight="600" fill="#556973">
            {destinationCountry}
          </text>

          <g ref={planeRef} opacity="0">
            <circle cx="0" cy="0" r="18" fill="#FFFFFF" opacity="0.85" />
            <path
              d="M-13 2 L13 2 M-2 -12 L2 -2 L12 1 L2 4 L-2 12 L-4 12 L-1 4 L-13 4 Z"
              fill="#102A35"
              stroke="#FFFFFF"
              strokeWidth="1"
              transform="rotate(-8)"
            />
          </g>

          <rect x="0" y="292" width="328" height="68" fill="url(#confirmFade)" />
        </svg>

        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
          <div className="inline-flex items-center gap-2 rounded-pill border border-border bg-white/90 px-3 py-1.5 text-xs font-medium text-foreground shadow-card backdrop-blur-sm">
            <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden="true" />
            Reference {reference}
          </div>
        </div>
      </div>

      <div className="border-t border-border p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">{STAGE_COPY[Math.min(stage, 2)].title}</p>
          <span className="text-xs font-medium tabular-nums text-foreground-muted">{Math.min(stage + 1, 3)} / 3</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-foreground-muted">{STAGE_COPY[Math.min(stage, 2)].hint}</p>
        <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
          {STAGE_COPY.map((item, index) => (
            <span
              key={item.title}
              className={cn(
                "h-1.5 flex-1 rounded-pill transition-colors duration-500",
                index <= stage ? "bg-primary" : "bg-surface-muted",
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
