"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CalendarDays,
  CalendarRange,
  CarFront,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Compass,
  ConciergeBell,
  DoorOpen,
  Loader2,
  MapPin,
  SlidersHorizontal,
  UserRound,
  Users,
} from "lucide-react";
import Decimal from "decimal.js";
import { AnimatePresence, motion } from "framer-motion";
import { Alert } from "@/components/ui/alert";
import { AppImage } from "@/components/ui/app-image";
import { Button } from "@/components/ui/button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { QuoteBreakdown } from "@/components/booking/quote-breakdown";
import { TravellerSelector, type TravellerCounts } from "@/components/booking/traveller-selector";
import { BookingConfirmed, type BookingConfirmationDetails } from "@/components/booking/booking-confirmed";
import { COUNTRIES } from "@/lib/constants";
import { formatMoney, type CurrencySettingsValues } from "@/lib/currency";
import { OPTION_CATEGORY_HELP, OPTION_CATEGORY_LABELS, SINGLE_SELECT_OPTION_CATEGORIES } from "@/lib/pricing/engine";
import { resolveDisplayPrice } from "@/lib/pricing/display";
import { scrollToTop } from "@/lib/scroll";
import { createBookingRequestAction, calculateQuoteAction } from "@/server/actions/booking-actions";
import type { PlannerData, PlannerPackage } from "@/server/repositories/content-repository";
import type { CurrencyCode, PricingSnapshot, QuoteLineItem } from "@/types/booking";
import { addDaysISO, cn, formatDate, isISODate, todayISO } from "@/lib/utils";

const STEPS = [
  { id: 1, label: "Trip" },
  { id: 2, label: "Dates" },
  { id: 3, label: "Travellers" },
  { id: 4, label: "Customize" },
  { id: 5, label: "Details" },
  { id: 6, label: "Review" },
] as const;

const CONTINUE_LABELS: Record<number, string> = {
  1: "Continue to dates",
  2: "Continue to travellers",
  3: "Continue to customize",
  4: "Continue to details",
  5: "Review request",
};

const OPTION_ICONS: Record<string, typeof Compass> = {
  accommodation: BedDouble,
  room: DoorOpen,
  transport: CarFront,
  guide: UserRound,
  activity: Compass,
  service: ConciergeBell,
};

type DateMode = "scheduled" | "custom" | "flexible";
type CalendarMonth = { year: number; month: number };
type QuotePayload = {
  packageId: string | null;
  destinationId: string;
  departureId: string | null;
  currency: CurrencyCode;
  departureDate: string;
  returnDate: string;
  dateFlexible: boolean;
  adults: number;
  children: number;
  infants: number;
  selectedOptionIds: string[];
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function monthFromISO(iso: string): CalendarMonth {
  const [year, month] = (isISODate(iso) ? iso : todayISO()).split("-").map(Number);
  return { year, month: month - 1 };
}

function monthLabel({ year, month }: CalendarMonth): string {
  return new Date(Date.UTC(year, month, 1)).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function shiftMonth({ year, month }: CalendarMonth, delta: number): CalendarMonth {
  const date = new Date(Date.UTC(year, month + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() };
}

function monthIndex({ year, month }: CalendarMonth): number {
  return year * 12 + month;
}

function isoFromParts(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function calendarCells({ year, month }: CalendarMonth): Array<{ iso: string; day: number } | null> {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: Array<{ iso: string; day: number } | null> = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({ iso: isoFromParts(year, month, day), day });
  }
  return cells;
}

function dateParts(iso: string): { month: string; day: string } {
  const date = new Date(`${iso}T00:00:00Z`);
  return {
    month: date.toLocaleString("en-US", { month: "short", timeZone: "UTC" }),
    day: date.toLocaleString("en-US", { day: "2-digit", timeZone: "UTC" }),
  };
}

function nightsBetween(startISO: string, endISO: string): number {
  const diff = new Date(`${endISO}T00:00:00Z`).getTime() - new Date(`${startISO}T00:00:00Z`).getTime();
  return Math.max(0, Math.round(diff / 86400000));
}

function travellerSummary(adults: number, children: number, infants: number): string {
  const parts = [
    `${adults} adult${adults === 1 ? "" : "s"}`,
    children ? `${children} child${children === 1 ? "" : "ren"}` : null,
    infants ? `${infants} infant${infants === 1 ? "" : "s"}` : null,
  ].filter(Boolean);
  return parts.join(", ");
}

function defaultOptionIds(pkg: PlannerPackage | null): string[] {
  if (!pkg) return [];
  const ids: string[] = [];
  for (const category of SINGLE_SELECT_OPTION_CATEGORIES) {
    const group = pkg.options.filter((option) => option.category === category);
    if (!group.length) continue;
    const free = group.find((option) => new Decimal(option.price).eq(0));
    if (free) ids.push(free.id);
  }
  return ids;
}

function defaultDateMode(pkg: PlannerPackage | null): DateMode {
  if (!pkg) return "custom";
  const hasFuture = pkg.departures.some((d) => d.status === "available" && d.departureDate >= todayISO());
  if (hasFuture) return "scheduled";
  return pkg.allowCustomDates ? "custom" : "scheduled";
}

export function TripPlannerWizard({
  data,
  settings,
  isAuthenticated,
  prefill,
  defaults,
}: {
  data: PlannerData;
  settings: CurrencySettingsValues;
  isAuthenticated: boolean;
  prefill?: { leadName: string; leadEmail: string; leadPhone: string; country: string };
  defaults?: { packageId?: string; destinationId?: string; departureDate?: string };
}) {
  const defaultPkg = defaults?.packageId ? data.packages.find((p) => p.id === defaults.packageId) ?? null : null;

  const [step, setStep] = useState(1);
  const [maxStep, setMaxStep] = useState(1);
  const [destinationId, setDestinationId] = useState(defaultPkg?.destinationId ?? defaults?.destinationId ?? "");
  const [selectedCountry, setSelectedCountry] = useState<string>(() => {
    const d = defaultPkg?.destinationId ?? defaults?.destinationId;
    const found = d ? data.destinations.find((x) => x.id === d) : null;
    return found?.country ?? "";
  });
  const [packageId, setPackageId] = useState<string | null>(defaultPkg?.id ?? null);
  const [isCustom, setIsCustom] = useState(false);
  const [dateMode, setDateMode] = useState<DateMode>(defaultDateMode(defaultPkg));
  const [departureId, setDepartureId] = useState<string | null>(null);
  const [departureDate, setDepartureDate] = useState(defaults?.departureDate ?? "");
  const [returnDate, setReturnDate] = useState(
    defaults?.departureDate && defaultPkg && isISODate(defaults.departureDate)
      ? addDaysISO(defaults.departureDate, Math.max(1, defaultPkg.durationNights))
      : "",
  );
  const [calendarMonth, setCalendarMonth] = useState<CalendarMonth>(() =>
    monthFromISO(defaults?.departureDate && isISODate(defaults.departureDate) ? defaults.departureDate : todayISO()),
  );
  const [counts, setCounts] = useState<TravellerCounts>({ adults: 2, children: 0, infants: 0 });
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>(defaultOptionIds(defaultPkg));
  const [currency, setCurrency] = useState<CurrencyCode>(settings.defaultCurrency);
  const [leadName, setLeadName] = useState(prefill?.leadName ?? "");
  const [leadEmail, setLeadEmail] = useState(prefill?.leadEmail ?? "");
  const [leadPhone, setLeadPhone] = useState(prefill?.leadPhone ?? "");
  const [country, setCountry] = useState(prefill?.country ?? "Nepal");
  const [specialRequests, setSpecialRequests] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");
  const [accepted, setAccepted] = useState(false);

  const [quoteResult, setQuoteResult] = useState<{
    key: string;
    pricing: PricingSnapshot | null;
    error: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingConfirmationDetails | null>(null);

  const { adults, children, infants } = counts;

  const selectedPackage = useMemo(
    () => (isCustom || !packageId ? null : data.packages.find((p) => p.id === packageId) ?? null),
    [data.packages, packageId, isCustom],
  );
  const destination = data.destinations.find((d) => d.id === destinationId) ?? null;
  const destinationPackages = data.packages.filter((p) => p.destinationId === destinationId);
  const countries = useMemo(
    () => Array.from(new Set(data.destinations.map((d) => d.country))).sort((a, b) => a.localeCompare(b)),
    [data.destinations],
  );
  const visibleDestinations = useMemo(
    () => (selectedCountry ? data.destinations.filter((d) => d.country === selectedCountry) : data.destinations),
    [data.destinations, selectedCountry],
  );
  const futureDepartures = selectedPackage
    ? selectedPackage.departures.filter((d) => d.status === "available" && d.departureDate >= todayISO())
    : [];
  const selectedDeparture =
    selectedPackage && departureId ? selectedPackage.departures.find((d) => d.id === departureId) ?? null : null;

  const optionGroups = useMemo(() => {
    if (!selectedPackage) return [];
    const categories = Array.from(new Set(selectedPackage.options.map((option) => option.category)));
    const order = ["accommodation", "room", "transport", "guide", "activity", "service"];
    categories.sort(
      (a, b) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)),
    );
    return categories.map((category) => ({
      category,
      label: OPTION_CATEGORY_LABELS[category] ?? category,
      help: OPTION_CATEGORY_HELP[category] ?? "",
      single: (SINGLE_SELECT_OPTION_CATEGORIES as readonly string[]).includes(category),
      options: selectedPackage.options.filter((option) => option.category === category),
    }));
  }, [selectedPackage]);

  const travellerTotal = adults + children + infants;
  const payload: QuotePayload = useMemo(
    () => ({
      packageId: isCustom ? null : packageId,
      destinationId,
      departureId: dateMode === "scheduled" ? departureId : null,
      currency,
      departureDate:
        dateMode === "scheduled"
          ? selectedDeparture?.departureDate ?? ""
          : dateMode === "custom"
            ? departureDate
            : "",
      returnDate:
        dateMode === "scheduled"
          ? selectedDeparture?.returnDate ?? ""
          : dateMode === "custom"
            ? returnDate
            : "",
      dateFlexible: dateMode === "flexible",
      adults,
      children,
      infants,
      selectedOptionIds: selectedPackage ? [...selectedOptionIds].sort() : [],
    }),
    [
      isCustom,
      packageId,
      destinationId,
      dateMode,
      departureId,
      currency,
      selectedDeparture,
      departureDate,
      returnDate,
      adults,
      children,
      infants,
      selectedOptionIds,
      selectedPackage,
    ],
  );

  const datesReady =
    dateMode === "flexible" ||
    (dateMode === "scheduled" && Boolean(departureId)) ||
    (dateMode === "custom" && isISODate(departureDate) && isISODate(returnDate));
  const canQuote = Boolean(destinationId) && (isCustom || Boolean(packageId)) && datesReady;
  const quoteKey = JSON.stringify(payload);
  const quoteFresh = canQuote && quoteResult?.key === quoteKey;
  const quote = quoteFresh ? quoteResult.pricing : null;
  const quoteError = quoteFresh ? quoteResult.error : null;
  const quoteLoading = canQuote && !quoteFresh;

  const dateLabel =
    dateMode === "flexible"
      ? "Flexible — we will suggest dates"
      : payload.departureDate && payload.returnDate
        ? `${formatDate(payload.departureDate)} – ${formatDate(payload.returnDate)}${
            dateMode === "scheduled" ? " (scheduled departure)" : ""
          }`
        : "Not chosen yet";

  const travellersLabel = travellerSummary(adults, children, infants);

  useEffect(() => {
    if (!canQuote) return;
    let cancelled = false;
    const key = quoteKey;
    const timer = setTimeout(async () => {
      const request = JSON.parse(key) as QuotePayload;
      const result = await calculateQuoteAction({
        ...request,
        packageId: request.packageId ?? null,
        departureId: request.departureId ?? null,
      });
      if (cancelled) return;
      if (result.ok) {
        setQuoteResult({ key, pricing: result.pricing, error: null });
      } else {
        setQuoteResult({ key, pricing: null, error: result.error });
      }
    }, 160);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [quoteKey, canQuote]);

  function clearFeedback() {
    setError(null);
    setFieldErrors({});
  }

  function chooseDestination(id: string) {
    const dest = data.destinations.find((d) => d.id === id);
    if (dest) setSelectedCountry(dest.country);
    if (id !== destinationId) {
      setDestinationId(id);
      setPackageId(null);
      setIsCustom(false);
      setDateMode("custom");
      setDepartureId(null);
      setDepartureDate("");
      setReturnDate("");
      setSelectedOptionIds([]);
    } else {
      setDestinationId(id);
    }
    clearFeedback();
    if (step > 1) setStep(1);
    setMaxStep(1);
  }

  function choosePackage(pkg: PlannerPackage) {
    clearFeedback();
    setPackageId(pkg.id);
    setIsCustom(false);
    setDateMode(defaultDateMode(pkg));
    setDepartureId(null);
    setDepartureDate("");
    setReturnDate("");
    setSelectedOptionIds(defaultOptionIds(pkg));
    setCounts((current) => {
      const total = current.adults + current.children + current.infants;
      if (total > pkg.maxTravellers) {
        const trimmed = { ...current };
        let excess = total - pkg.maxTravellers;
        const cutInfants = Math.min(trimmed.infants, excess);
        trimmed.infants -= cutInfants;
        excess -= cutInfants;
        const cutChildren = Math.min(trimmed.children, excess);
        trimmed.children -= cutChildren;
        excess -= cutChildren;
        trimmed.adults = Math.max(1, trimmed.adults - excess);
        return trimmed;
      }
      if (total < pkg.minTravellers) {
        return { ...current, adults: current.adults + (pkg.minTravellers - total) };
      }
      return current;
    });
  }

  function chooseCustom() {
    clearFeedback();
    setPackageId(null);
    setIsCustom(true);
    setDateMode("custom");
    setDepartureId(null);
    setSelectedOptionIds([]);
  }

  function changeDateMode(mode: DateMode) {
    clearFeedback();
    setDateMode(mode);
    if (mode !== "scheduled") setDepartureId(null);
    if (mode === "custom" && isISODate(departureDate)) setCalendarMonth(monthFromISO(departureDate));
  }

  function handleDepartureDateChange(value: string) {
    setDepartureDate(value);
    if (isISODate(value)) setCalendarMonth(monthFromISO(value));
    if (selectedPackage && isISODate(value)) {
      const suggestion = addDaysISO(value, Math.max(1, selectedPackage.durationNights));
      if (!returnDate || returnDate <= value) setReturnDate(suggestion);
    }
  }

  function pickCalendarDate(iso: string) {
    clearFeedback();
    if (iso < todayISO()) return;
    const hasDeparture = isISODate(departureDate);
    const hasReturn = isISODate(returnDate);

    if (!hasDeparture || hasReturn || iso < departureDate) {
      setDepartureDate(iso);
      setReturnDate(selectedPackage ? addDaysISO(iso, Math.max(1, selectedPackage.durationNights)) : "");
      return;
    }
    if (iso <= departureDate) {
      setDepartureDate(iso);
      return;
    }
    setReturnDate(iso);
  }

  function toggleOption(category: string, optionId: string, single: boolean) {
    setSelectedOptionIds((current) => {
      if (single) {
        const categoryIds =
          selectedPackage?.options.filter((option) => option.category === category).map((option) => option.id) ?? [];
        return [...current.filter((id) => !categoryIds.includes(id)), optionId];
      }
      return current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId];
    });
  }

  function goToStep(target: number) {
    if (target <= maxStep && target >= 1) {
      clearFeedback();
      setStep(target);
      scrollToTop({ immediate: true });
    }
  }

  function advance(target: number) {
    clearFeedback();
    setStep(target);
    setMaxStep((current) => Math.max(current, target));
    scrollToTop({ immediate: true });
  }

  function validateStepOne(): boolean {
    if (!destinationId) return setError("Choose a destination to continue."), false;
    if (!isCustom && !packageId)
      return setError("Choose one of the journeys below, or ask us to design a custom trip."), false;
    return true;
  }

  function validateStepTwo(): boolean {
    const errs: Record<string, string> = {};
    if (dateMode === "scheduled") {
      if (!departureId || !selectedDeparture) errs.departureId = "Choose a scheduled departure.";
      else if (!selectedPackage?.allowCustomDates && !futureDepartures.some((d) => d.id === departureId))
        errs.departureId = "Choose an available departure.";
    } else if (dateMode === "custom") {
      if (!isISODate(departureDate)) errs.departureDate = "Choose a departure date.";
      else if (departureDate < todayISO()) errs.departureDate = "Departure date cannot be in the past.";
      if (!isISODate(returnDate)) errs.returnDate = "Choose a return date.";
      else if (isISODate(departureDate) && returnDate < departureDate)
        errs.returnDate = "Return date must be on or after departure.";
      else if (isISODate(departureDate) && returnDate === departureDate)
        errs.returnDate = "Return date must be at least one day after departure.";
    }
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      return false;
    }
    if (dateMode === "flexible" && selectedPackage && !selectedPackage.allowCustomDates) {
      setError("This trip runs on scheduled dates only. Choose a departure.");
      return false;
    }
    if (quoteLoading) return false;
    if (quoteError) {
      if (quoteError.toLowerCase().includes("departure")) {
        setFieldErrors({ departureId: quoteError });
      }
      return false;
    }
    if (!quote) {
      setError("We could not prepare an estimate for those dates. Check the details and try again.");
      return false;
    }
    return true;
  }

  function validateStepThree(): boolean {
    if (adults < 1) return setError("At least one adult is required."), false;
    if (selectedPackage) {
      if (travellerTotal < selectedPackage.minTravellers)
        return (
          setError(
            `This trip requires at least ${selectedPackage.minTravellers} traveller${selectedPackage.minTravellers === 1 ? "" : "s"}.`,
          ),
          false
        );
      if (travellerTotal > selectedPackage.maxTravellers)
        return setError(`This trip accepts up to ${selectedPackage.maxTravellers} travellers.`), false;
    }
    if (quoteLoading) return false;
    if (quoteError) return false;
    if (!quote) return setError("Add your travel dates first so we can estimate your trip."), false;
    return true;
  }

  function validateStepFive(): boolean {
    const errs: Record<string, string> = {};
    if (leadName.trim().length < 2) errs.leadName = "Enter the lead traveller's full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim())) errs.leadEmail = "Enter a valid email address.";
    if (leadPhone.trim().length < 5) errs.leadPhone = "Enter a phone number.";
    if (country.trim().length < 2) errs.country = "Choose your country.";
    if (Object.keys(errs).length) {
      setFieldErrors(errs);
      setError("Check the highlighted details before continuing.");
      return false;
    }
    return true;
  }

  function handleContinue() {
    if (step === 1) {
      if (validateStepOne()) advance(2);
      return;
    }
    if (step === 2) {
      if (validateStepTwo()) advance(3);
      return;
    }
    if (step === 3) {
      if (validateStepThree()) advance(4);
      return;
    }
    if (step === 4) {
      if (quoteLoading) return;
      if (quoteError) return;
      if (!quote) return setError("We need your dates and travellers before customizing."), undefined;
      advance(5);
      return;
    }
    if (step === 5) {
      if (validateStepFive()) advance(6);
    }
  }

  async function handleSubmit() {
    clearFeedback();
    if (!accepted)
      return setError("Please confirm that you understand this is a booking request, not a confirmed booking.");
    if (!quote) return setError("Wait for the estimate to finish updating, then try again.");
    if (quoteLoading) return setError("Your estimate is still updating. Please wait a moment.");
    if (!destinationId) return setError("Choose a destination first.");
    const currentQuote = quote;
    setSubmitting(true);
    try {
      const result = await createBookingRequestAction({
        packageId: isCustom ? null : packageId,
        destinationId,
        departureId: dateMode === "scheduled" ? departureId : null,
        currency,
        departureDate: payload.departureDate,
        returnDate: payload.returnDate,
        dateFlexible: dateMode === "flexible",
        adults,
        children,
        infants,
        selectedOptionIds: payload.selectedOptionIds,
        leadName: leadName.trim(),
        leadEmail: leadEmail.trim(),
        leadPhone: leadPhone.trim(),
        country: country.trim(),
        specialRequests: specialRequests.trim(),
        emergencyContactName: emergencyName.trim(),
        emergencyContactPhone: emergencyPhone.trim(),
      });
      if (result.ok && result.data) {
        setConfirmation({
          reference: result.data.reference,
          trackingUrl: result.data.trackingUrl,
          signedIn: result.data.signedIn,
          destinationName: destination?.name ?? currentQuote.destinationName,
          destinationCountry: destination?.country ?? "",
          packageName: currentQuote.packageName,
          dateLabel: dateLabel === "Not chosen yet" ? "Dates to be confirmed" : dateLabel,
          travellersLabel,
          leadName: leadName.trim(),
          leadEmail: leadEmail.trim(),
          estimatedTotal: formatMoney(currentQuote.total, currentQuote.currency, settings),
          currency: currentQuote.currency,
          isCustomQuote: currentQuote.isCustomQuote,
        });
        scrollToTop({ immediate: true });
        return;
      }
      const failure = result as { error?: string; field?: string };
      setError(failure.error ?? "We could not submit your request. Please try again.");
      if (failure.field && ["departureDate", "returnDate", "departureId"].includes(failure.field)) setStep(2);
      else if (["adults", "children", "infants", "travellers"].includes(failure.field ?? "")) setStep(3);
      else if (["leadName", "leadEmail", "leadPhone", "country"].includes(failure.field ?? "")) setStep(5);
      else if (failure.field === "selectedOptionIds") setStep(4);
    } catch {
      setError("We could not submit your request right now. Please try again in a moment.");
    } finally {
      setSubmitting(false);
    }
  }

  function planAnother() {
    setConfirmation(null);
    setStep(1);
    setMaxStep(1);
    setDestinationId("");
    setPackageId(null);
    setIsCustom(false);
    setDateMode("custom");
    setDepartureId(null);
    setDepartureDate("");
    setReturnDate("");
    setCounts({ adults: 2, children: 0, infants: 0 });
    setSelectedOptionIds([]);
    setSpecialRequests("");
    setEmergencyName("");
    setEmergencyPhone("");
    setAccepted(false);
    setQuoteResult(null);
    clearFeedback();
    scrollToTop({ immediate: true });
  }

  if (confirmation) {
    return <BookingConfirmed details={confirmation} onPlanAnother={planAnother} />;
  }

  const money = (amount: string, code: CurrencyCode) => formatMoney(amount, code, settings);
  const today = todayISO();
  const currentMonth = monthFromISO(today);
  const currentMonthIndex = monthIndex(currentMonth);
  const calendarIndex = monthIndex(calendarMonth);

  const navActions = (
    <div className="flex items-center gap-2">
      {step > 1 ? (
        <Button type="button" variant="outline" onClick={() => goToStep(step - 1)} disabled={submitting}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Button>
      ) : null}
      {step < 6 ? (
        <Button type="button" onClick={handleContinue} disabled={quoteLoading || Boolean(quoteError) || submitting}>
          {quoteLoading && step >= 2 ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {CONTINUE_LABELS[step] ?? "Continue"}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Button>
      ) : (
        <Button type="button" onClick={handleSubmit} disabled={submitting || !accepted || quoteLoading || !quote}>
          {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
          {submitting ? "Sending request…" : "Submit booking request"}
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl">
      <div className="min-w-0">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Shape your journey, one detail at a time
            </h1>
          </div>
          <div className="shrink-0 self-start sm:self-center">{navActions}</div>
        </div>



        <div className="rounded-panel border border-border bg-surface p-5 shadow-card sm:p-7 lg:p-8">
          {error ? (
            <Alert variant="danger" className="mb-5">
              {error}
            </Alert>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -14 }}
              transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }}
            >
              {/* Step 1 — Trip */}
              {step === 1 ? (
                <div>
                  <StepHeading
                    eyebrow="Step 1 · Trip"
                    title="Where would you like to go?"
                    description="Start with a country, then choose the place that feels right."
                  />

                  <div className="mt-6 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-start">
                    <div className="rounded-card border border-border bg-surface-muted/40 p-4 sm:p-5">
                      <FormRow label="Country" htmlFor="plan-country">
                        <SelectField
                          id="plan-country"
                          value={selectedCountry}
                          onChange={(next) => {
                            setSelectedCountry(next);
                            if (destinationId) {
                              const current = data.destinations.find((d) => d.id === destinationId);
                              if (current && current.country !== next) {
                                setDestinationId("");
                                setPackageId(null);
                                setIsCustom(false);
                                setSelectedOptionIds([]);
                              }
                            }
                            clearFeedback();
                          }}
                          placeholder="Select a country"
                          ariaLabel="Select a country"
                          options={[{ value: "", label: "All countries" }, ...countries.map((c) => ({ value: c, label: c }))]}
                        />
                      </FormRow>
                      {!destination ? (
                        <p className="mt-4 text-sm leading-relaxed text-foreground-muted">
                          Select a destination to see available journeys.
                        </p>
                      ) : (
                        <p className="mt-4 text-sm leading-relaxed text-foreground-muted">
                          Destination selected. Choose a journey on the right.
                        </p>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-foreground">
                          {selectedCountry ? `Places in ${selectedCountry}` : "Popular places"}
                        </p>
                        <p className="text-xs text-foreground-muted">{visibleDestinations.length} {visibleDestinations.length === 1 ? "place" : "places"}</p>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {visibleDestinations.map((item) => {
                        const active = destinationId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => chooseDestination(item.id)}
                            aria-pressed={active}
                            className={cn(
                              "group flex items-center gap-4 rounded-card border-2 bg-surface p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                              active
                                ? "border-primary bg-primary-soft/30 shadow-sm"
                                : "border-border hover:border-border-strong hover:bg-surface-muted/40",
                            )}
                          >
                            <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-field bg-surface-muted sm:h-24 sm:w-28">
                              <AppImage
                                src={item.coverUrl}
                                alt={item.name}
                                fill
                                sizes="(min-width: 640px) 112px, 96px"
                                className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                              />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-3">
                                <span className="block min-w-0">
                                  <span className="block truncate text-sm font-semibold text-foreground sm:text-base">{item.name}</span>
                                  <span className="mt-1 flex items-center gap-1 text-xs text-foreground-muted">
                                    <MapPin className="size-3 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{item.country}{item.region ? ` · ${item.region}` : ""}</span>
                                  </span>
                                </span>
                                <span
                                  className={cn(
                                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                                    active ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-surface",
                                  )}
                                  aria-hidden="true"
                                >
                                  {active ? <Check className="size-3" /> : null}
                                </span>
                              </span>
                              <span className="mt-2 line-clamp-2 block text-xs leading-relaxed text-foreground-muted">
                                {item.shortDescription}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  </div>

                  <AnimatePresence mode="wait" initial={false}>
                    {destination ? (
                      <motion.div
                        key={destination.id}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                        className="mt-7"
                      >
                        <fieldset className="mt-2">
                          <legend className="text-sm font-semibold text-foreground">
                            Choose your journey in {destination.name}
                          </legend>
                          <p className="mt-1 text-sm text-foreground-muted">
                            Pick one of our planned journeys, or ask us to design something bespoke.
                          </p>
                          <div className="mt-4 space-y-3">
                            {destinationPackages.map((pkg) => {
                              const active = !isCustom && packageId === pkg.id;
                              const price = resolveDisplayPrice(pkg.pricing, currency, settings);
                              return (
                                <button
                                  key={pkg.id}
                                  type="button"
                                  onClick={() => choosePackage(pkg)}
                                  aria-pressed={active}
                                  className={cn(
                                    "group flex w-full items-center gap-4 rounded-card border-2 p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                    active
                                      ? "border-primary bg-primary-soft/40 shadow-sm"
                                      : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/40",
                                  )}
                                >
                                  <span className="relative hidden h-20 w-28 shrink-0 overflow-hidden rounded-field bg-surface-muted sm:block">
                                    <AppImage
                                      src={pkg.coverUrl}
                                      alt={pkg.name}
                                      fill
                                      sizes="112px"
                                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-sm font-semibold text-foreground sm:text-base">
                                      {pkg.name}
                                    </span>
                                    <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-muted">
                                      <span className="inline-flex items-center gap-1">
                                        <Clock3 className="size-3.5" aria-hidden="true" /> {pkg.durationDays} days /{" "}
                                        {pkg.durationNights} nights
                                      </span>
                                      <span className="inline-flex items-center gap-1">
                                        <Users className="size-3.5" aria-hidden="true" /> {pkg.minTravellers}–
                                        {pkg.maxTravellers} travellers
                                      </span>
                                    </span>
                                    <span className="mt-1.5 line-clamp-2 block text-xs leading-relaxed text-foreground-muted">
                                      {pkg.summary}
                                    </span>
                                  </span>
                                  <span className="shrink-0 text-right">
                                    {price ? (
                                      <>
                                        <span className="block text-sm font-bold text-foreground">
                                          {formatMoney(price.amount, price.currency, settings)}
                                        </span>
                                        <span className="block text-[11px] text-foreground-muted">from / person</span>
                                      </>
                                    ) : (
                                      <span className="text-xs font-medium text-foreground-muted">Price on request</span>
                                    )}
                                    <span
                                      className={cn(
                                        "ml-auto mt-2 flex size-5 items-center justify-center rounded-pill border",
                                        active
                                          ? "border-primary bg-primary text-primary-foreground"
                                          : "border-border-strong",
                                      )}
                                    >
                                      {active ? <Check className="size-3" aria-hidden="true" /> : null}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}

                            <button
                              type="button"
                              onClick={chooseCustom}
                              aria-pressed={isCustom}
                              className={cn(
                                "flex w-full items-center gap-4 rounded-card border-2 border-dashed p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                                isCustom
                                  ? "border-primary bg-primary-soft/40 shadow-sm"
                                  : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/40",
                              )}
                            >
                              <span className="flex size-11 shrink-0 items-center justify-center rounded-pill bg-accent-soft text-accent">
                                <Compass className="size-5" aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-foreground">
                                  Design a custom trip to {destination.name}
                                </span>
                                <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">
                                  Not sure which journey fits? Describe your idea and our team will quote it by hand.
                                </span>
                              </span>
                              <span
                                className={cn(
                                  "flex size-5 shrink-0 items-center justify-center rounded-pill border",
                                  isCustom ? "border-primary bg-primary text-primary-foreground" : "border-border-strong",
                                )}
                              >
                                {isCustom ? <Check className="size-3" aria-hidden="true" /> : null}
                              </span>
                            </button>
                          </div>
                        </fieldset>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              ) : null}

              {/* Step 2 — Dates */}
              {step === 2 && destination ? (
                <div>
                  <StepHeading
                    eyebrow="Step 2 · Dates"
                    title="When would you like to travel?"
                    description={
                      selectedPackage
                        ? `${selectedPackage.name} · ${selectedPackage.durationDays} days / ${selectedPackage.durationNights} nights in ${destination.name}.`
                        : `Custom trip to ${destination.name}. Choose the dates you have in mind, or tell us you are flexible.`
                    }
                  />

                  <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Date selection mode">
                    {selectedPackage && futureDepartures.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => changeDateMode("scheduled")}
                        aria-pressed={dateMode === "scheduled"}
                        className={cn(
                          "inline-flex items-center gap-2 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
                          dateMode === "scheduled"
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
                        )}
                      >
                        <CalendarRange className="size-4" aria-hidden="true" />
                        Scheduled departures
                      </button>
                    ) : null}
                    {!selectedPackage || selectedPackage.allowCustomDates ? (
                      <>
                        <button
                          type="button"
                          onClick={() => changeDateMode("custom")}
                          aria-pressed={dateMode === "custom"}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
                            dateMode === "custom"
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
                          )}
                        >
                          <CalendarDays className="size-4" aria-hidden="true" />
                          Choose my dates
                        </button>
                        <button
                          type="button"
                          onClick={() => changeDateMode("flexible")}
                          aria-pressed={dateMode === "flexible"}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-pill border px-4 py-2 text-sm font-medium transition-colors",
                            dateMode === "flexible"
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-surface text-foreground-muted hover:border-border-strong hover:text-foreground",
                          )}
                        >
                          <SlidersHorizontal className="size-4" aria-hidden="true" />
                          I&apos;m flexible
                        </button>
                      </>
                    ) : null}
                  </div>

                  {selectedPackage && !selectedPackage.allowCustomDates && futureDepartures.length === 0 ? (
                    <Alert variant="warning" className="mt-5">
                      This trip has no open scheduled departures right now.{" "}
                      <Link href="/contact" className="font-semibold underline underline-offset-4">
                        Contact our travel team
                      </Link>{" "}
                      and we will help you find an alternative.
                    </Alert>
                  ) : null}

                  {dateMode === "scheduled" && selectedPackage ? (
                    <fieldset className="mt-6">
                      <legend className="text-sm font-semibold text-foreground">Available departure dates</legend>
                      {futureDepartures.length ? (
                        <div className="mt-3 space-y-2.5">
                          {futureDepartures.map((departure) => {
                            const active = departureId === departure.id;
                            const parts = dateParts(departure.departureDate);
                            return (
                              <label
                                key={departure.id}
                                className={cn(
                                  "flex cursor-pointer items-center gap-4 rounded-card border-2 p-3.5 transition-all focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                                  active
                                    ? "border-primary bg-primary-soft/40 shadow-sm"
                                    : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/40",
                                )}
                              >
                                <input
                                  type="radio"
                                  name="departure"
                                  value={departure.id}
                                  checked={active}
                                  onChange={() => {
                                    clearFeedback();
                                    setDepartureId(departure.id);
                                  }}
                                  className="sr-only"
                                />
                                <span
                                  className={cn(
                                    "flex w-14 shrink-0 flex-col items-center justify-center rounded-field border py-2",
                                    active
                                      ? "border-primary/30 bg-primary text-primary-foreground"
                                      : "border-border bg-surface-muted/60 text-foreground",
                                  )}
                                >
                                  <span className="text-[10px] font-semibold uppercase tracking-[0.1em] opacity-80">
                                    {parts.month}
                                  </span>
                                  <span className="text-xl font-bold leading-none tabular-nums">{parts.day}</span>
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-foreground">
                                    <CalendarDays className="size-4 text-primary" aria-hidden="true" />
                                    {formatDate(departure.departureDate)} – {formatDate(departure.returnDate)}
                                  </span>
                                  <span className="mt-1 block text-xs text-foreground-muted">
                                    Scheduled departure · up to {departure.capacity} travellers
                                    {departure.notes ? ` · ${departure.notes}` : ""}
                                  </span>
                                </span>
                                <span
                                  className={cn(
                                    "flex size-5 shrink-0 items-center justify-center rounded-pill border",
                                    active
                                      ? "border-primary bg-primary text-primary-foreground"
                                      : "border-border-strong",
                                  )}
                                >
                                  {active ? <Check className="size-3" aria-hidden="true" /> : null}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-3 rounded-field bg-surface-muted px-4 py-3 text-sm text-foreground-muted">
                          No scheduled departures are open for this trip.
                        </p>
                      )}
                      {fieldErrors.departureId ? (
                        <p className="mt-2 text-sm font-medium text-danger" role="alert">
                          {fieldErrors.departureId}
                        </p>
                      ) : null}
                    </fieldset>
                  ) : null}

                  {dateMode === "custom" ? (
                    <div className="mt-6">
                      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
                        <div className="rounded-card border border-border bg-surface p-4 sm:p-5">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setCalendarMonth((current) => shiftMonth(current, -1))}
                              disabled={calendarIndex <= currentMonthIndex}
                              aria-label="Previous month"
                              className="inline-flex size-9 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-35"
                            >
                              <ChevronLeft className="size-4" aria-hidden="true" />
                            </button>
                            <p className="text-sm font-semibold text-foreground" aria-live="polite">
                              {monthLabel(calendarMonth)}
                            </p>
                            <button
                              type="button"
                              onClick={() => setCalendarMonth((current) => shiftMonth(current, 1))}
                              disabled={calendarIndex >= currentMonthIndex + 24}
                              aria-label="Next month"
                              className="inline-flex size-9 items-center justify-center rounded-pill border border-border bg-surface text-foreground transition-colors hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-35"
                            >
                              <ChevronRight className="size-4" aria-hidden="true" />
                            </button>
                          </div>

                          <div className="mt-4 grid grid-cols-7 gap-1 text-center">
                            {WEEKDAYS.map((weekday) => (
                              <span
                                key={weekday}
                                className="py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground-subtle"
                              >
                                {weekday}
                              </span>
                            ))}
                            {calendarCells(calendarMonth).map((cell, index) => {
                              if (!cell) return <span key={`blank-${index}`} aria-hidden="true" />;
                              const { iso, day } = cell;
                              const past = iso < today;
                              const isStart = iso === departureDate;
                              const isEnd = iso === returnDate;
                              const inRange =
                                isISODate(departureDate) &&
                                isISODate(returnDate) &&
                                iso > departureDate &&
                                iso < returnDate;
                              const isToday = iso === today;
                              return (
                                <button
                                  key={iso}
                                  type="button"
                                  onClick={() => pickCalendarDate(iso)}
                                  disabled={past}
                                  aria-pressed={isStart || isEnd}
                                  aria-current={isToday ? "date" : undefined}
                                  aria-label={formatDate(iso)}
                                  className={cn(
                                    "flex h-10 items-center justify-center rounded-field text-sm font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                    isStart || isEnd
                                      ? "bg-primary text-primary-foreground shadow-sm"
                                      : inRange
                                        ? "bg-primary-soft text-primary"
                                        : past
                                          ? "cursor-not-allowed text-foreground-subtle/35"
                                          : "text-foreground hover:bg-surface-muted",
                                    isToday && !isStart && !isEnd && "ring-1 ring-inset ring-border-strong",
                                  )}
                                >
                                  {day}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex flex-col gap-3">
                          <div className="rounded-card border border-border bg-surface-muted/50 p-4">
                            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground-subtle">
                              Selected dates
                            </p>
                            <div className="mt-3 space-y-3">
                              <div>
                                <p className="text-[11px] font-medium text-foreground-muted">Departure</p>
                                <p
                                  className={cn(
                                    "mt-0.5 text-sm font-semibold",
                                    isISODate(departureDate) ? "text-foreground" : "text-foreground-subtle",
                                  )}
                                >
                                  {isISODate(departureDate) ? formatDate(departureDate) : "Pick a date"}
                                </p>
                                {fieldErrors.departureDate ? (
                                  <p className="mt-1 text-xs font-medium text-danger" role="alert">
                                    {fieldErrors.departureDate}
                                  </p>
                                ) : null}
                              </div>
                              <div className="h-px bg-border" />
                              <div>
                                <p className="text-[11px] font-medium text-foreground-muted">Return</p>
                                <p
                                  className={cn(
                                    "mt-0.5 text-sm font-semibold",
                                    isISODate(returnDate) ? "text-foreground" : "text-foreground-subtle",
                                  )}
                                >
                                  {isISODate(returnDate) ? formatDate(returnDate) : "Pick a date"}
                                </p>
                                {fieldErrors.returnDate ? (
                                  <p className="mt-1 text-xs font-medium text-danger" role="alert">
                                    {fieldErrors.returnDate}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                            {isISODate(departureDate) && isISODate(returnDate) && returnDate > departureDate ? (
                              <p className="mt-3 inline-flex items-center gap-1.5 rounded-pill bg-surface px-2.5 py-1 text-xs font-medium text-foreground-muted ring-1 ring-border">
                                <CalendarDays className="size-3.5 text-primary" aria-hidden="true" />
                                {nightsBetween(departureDate, returnDate)} nights away
                              </p>
                            ) : null}
                            {selectedPackage &&
                            isISODate(departureDate) &&
                            (!isISODate(returnDate) || returnDate <= departureDate) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setReturnDate(
                                    addDaysISO(departureDate, Math.max(1, selectedPackage.durationNights)),
                                  )
                                }
                                className="mt-3 w-full rounded-pill border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground-muted transition-colors hover:border-border-strong hover:text-foreground"
                              >
                                Use {selectedPackage.durationNights}-night length
                              </button>
                            ) : null}
                          </div>
                          <div className="rounded-card border border-border p-4 text-xs leading-relaxed text-foreground-muted">
                            <p className="flex items-center gap-1.5 font-semibold text-foreground">
                              <CalendarDays className="size-3.5 text-primary" aria-hidden="true" />
                              Choosing dates
                            </p>
                            <p className="mt-1.5">
                              Pick a departure date, then a return date. Choose any date again to start a fresh range.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-4 rounded-card border border-border bg-surface-muted/30 p-4 sm:grid-cols-2 sm:p-5">
                        <FormRow label="Departure date" htmlFor="trip-departure" required>
                          <DatePicker
                            id="trip-departure"
                            min={today}
                            value={departureDate}
                            onChange={(next) => {
                              clearFeedback();
                              handleDepartureDateChange(next);
                            }}
                            placeholder="Select departure date"
                          />
                        </FormRow>
                        <FormRow label="Return date" htmlFor="trip-return" required>
                          <DatePicker
                            id="trip-return"
                            min={departureDate || today}
                            value={returnDate}
                            onChange={(next) => {
                              clearFeedback();
                              setReturnDate(next);
                            }}
                            placeholder="Select return date"
                          />
                        </FormRow>
                      </div>
                    </div>
                  ) : null}

                  {dateMode === "flexible" ? (
                    <div className="mt-6 rounded-card border border-border bg-surface-muted/50 px-5 py-5">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <SlidersHorizontal className="size-4 text-primary" aria-hidden="true" /> Flexible dates
                      </p>
                      <p className="mt-2 text-sm leading-relaxed text-foreground-muted">
                        Tell us the month or season you have in mind in the special requests box. Our team will propose
                        dates that fit the trip and check availability before sending your quotation.
                      </p>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {/* Step 3 — Travellers */}
              {step === 3 ? (
                <div>
                  <StepHeading
                    eyebrow="Step 3 · Travellers"
                    title="Who is travelling?"
                    description={
                      selectedPackage
                        ? `This trip is designed for ${selectedPackage.minTravellers} to ${selectedPackage.maxTravellers} travellers. Children aged 2–11 receive reduced pricing where available; infants under 2 travel at the infant rate.`
                        : "Tell us how many people are travelling. Adults are 12+, children 2–11, infants under 2."
                    }
                  />
                  <div className="mt-6">
                    <TravellerSelector
                      value={counts}
                      onChange={setCounts}
                      onBeforeChange={clearFeedback}
                      minTravellers={selectedPackage?.minTravellers}
                      maxTravellers={selectedPackage?.maxTravellers}
                    />
                  </div>
                </div>
              ) : null}

              {/* Step 4 — Customize */}
              {step === 4 ? (
                <div>
                  <StepHeading
                    eyebrow="Step 4 · Customize"
                    title="Make the trip yours"
                    description={
                      selectedPackage
                        ? "Choose the stay, transport and extras that suit you. Your estimate updates live as you select."
                        : "Custom trips are shaped by our team. Continue to share your details and tell us what you have in mind."
                    }
                  />

                  {selectedPackage && optionGroups.length ? (
                    <div className="mt-7 space-y-7">
                      {optionGroups.map((group, groupIndex) => {
                        const Icon = OPTION_ICONS[group.category] ?? SlidersHorizontal;
                        return (
                          <motion.fieldset
                            key={group.category}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.32,
                              delay: Math.min(groupIndex * 0.06, 0.24),
                              ease: [0.2, 0, 0, 1],
                            }}
                          >
                            <legend className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                              <span className="flex size-8 items-center justify-center rounded-field bg-accent-soft text-accent">
                                <Icon className="size-4" aria-hidden="true" />
                              </span>
                              {group.label}
                            </legend>
                            <p className="mt-1.5 text-xs text-foreground-muted">{group.help}</p>
                            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                              {group.options.map((option) => {
                                const checked = selectedOptionIds.includes(option.id);
                                const included = new Decimal(option.price).eq(0);
                                return (
                                  <label
                                    key={option.id}
                                    className={cn(
                                      "flex cursor-pointer items-start gap-3 rounded-card border-2 p-4 transition-all focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
                                      checked
                                        ? "border-primary bg-primary-soft/35 shadow-sm"
                                        : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted/40",
                                    )}
                                  >
                                    <input
                                      type={group.single ? "radio" : "checkbox"}
                                      name={group.single ? `option-${group.category}` : undefined}
                                      value={option.id}
                                      checked={checked}
                                      onChange={() => {
                                        clearFeedback();
                                        toggleOption(group.category, option.id, group.single);
                                      }}
                                      className="sr-only"
                                    />
                                    <span
                                      className={cn(
                                        "mt-0.5 flex size-5 shrink-0 items-center justify-center border-2 transition-colors",
                                        group.single ? "rounded-full" : "rounded-[6px]",
                                        checked
                                          ? "border-primary bg-primary text-primary-foreground"
                                          : "border-border-strong bg-surface",
                                      )}
                                    >
                                      {checked ? <Check className="size-3" aria-hidden="true" /> : null}
                                    </span>
                                    <span className="min-w-0 flex-1">
                                      <span className="flex items-start justify-between gap-3">
                                        <span className="text-sm font-semibold text-foreground">{option.name}</span>
                                        <span
                                          className={cn(
                                            "shrink-0 rounded-pill border px-2.5 py-1 text-right text-[11px] font-semibold",
                                            included
                                              ? "border-accent/20 bg-accent-soft text-accent"
                                              : "border-border bg-surface text-foreground",
                                          )}
                                        >
                                          {included ? "Included" : money(option.price, option.currency)}
                                        </span>
                                      </span>
                                      {option.description ? (
                                        <span className="mt-1 block text-xs leading-relaxed text-foreground-muted">
                                          {option.description}
                                        </span>
                                      ) : null}
                                      {!included ? (
                                        <span className="mt-1.5 block text-[11px] text-foreground-subtle">
                                          {option.pricingUnit === "per_booking" ? "per booking" : "per traveller"}
                                        </span>
                                      ) : null}
                                    </span>
                                  </label>
                                );
                              })}
                            </div>
                          </motion.fieldset>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-6 flex items-start gap-3 rounded-card border border-border bg-surface-muted/50 px-5 py-5 text-sm leading-relaxed text-foreground-muted">
                      <SlidersHorizontal className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        {isCustom
                          ? "There are no preset options for a custom trip. Add your ideas and preferences in the next step; our team will design the details with you."
                          : "This journey comes as described, with no extra options to choose. Continue to add your details."}
                      </span>
                    </div>
                  )}
                </div>
              ) : null}

              {/* Step 5 — Details */}
              {step === 5 ? (
                <div>
                  <StepHeading
                    eyebrow="Step 5 · Details"
                    title="Your details"
                    description={`We use these details to prepare your quotation and contact you about this request. ${
                      isAuthenticated
                        ? "Your profile details are prefilled."
                        : "Already have an account? Sign in first to keep this request in your dashboard."
                    }`}
                  />
                  {!isAuthenticated ? (
                    <p className="mt-2 text-sm">
                      <Link
                        href="/login?next=/plan"
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Sign in
                      </Link>{" "}
                      <span className="text-foreground-muted">
                        — or submit below and we will link this request to an account with the same email.
                      </span>
                    </p>
                  ) : null}

                  <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] xl:items-start">
                    <div className="rounded-card border border-border p-4 sm:p-5">
                      <p className="text-sm font-semibold text-foreground">Lead traveller</p>
                      <div className="mt-4 grid gap-5 sm:grid-cols-2">
                        <FormRow label="Full name" htmlFor="lead-name" error={fieldErrors.leadName} required>
                          <Input
                            id="lead-name"
                            autoComplete="name"
                            value={leadName}
                            onChange={(event) => setLeadName(event.target.value)}
                            aria-invalid={Boolean(fieldErrors.leadName) || undefined}
                          />
                        </FormRow>
                        <FormRow
                          label="Email address"
                          htmlFor="lead-email"
                          error={fieldErrors.leadEmail}
                          hint="Your quotation and updates are sent here."
                          required
                        >
                          <Input
                            id="lead-email"
                            type="email"
                            autoComplete="email"
                            value={leadEmail}
                            onChange={(event) => setLeadEmail(event.target.value)}
                            aria-invalid={Boolean(fieldErrors.leadEmail) || undefined}
                          />
                        </FormRow>
                        <FormRow
                          label="Phone number"
                          htmlFor="lead-phone"
                          error={fieldErrors.leadPhone}
                          hint="Include your country code."
                          required
                        >
                          <Input
                            id="lead-phone"
                            type="tel"
                            autoComplete="tel"
                            value={leadPhone}
                            onChange={(event) => setLeadPhone(event.target.value)}
                            aria-invalid={Boolean(fieldErrors.leadPhone) || undefined}
                          />
                        </FormRow>
                        <FormRow label="Country of residence" htmlFor="lead-country" error={fieldErrors.country} required>
                          <SelectField
                            id="lead-country"
                            value={country}
                            onChange={(next) => setCountry(next)}
                            placeholder="Choose a country"
                            ariaLabel="Country of residence"
                            options={[{ value: "", label: "Choose a country" }, ...COUNTRIES.map((item) => ({ value: item, label: item }))]}
                          />
                        </FormRow>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="rounded-card border border-border p-4 sm:p-5">
                        <FormRow
                          label="Special requests"
                          htmlFor="lead-requests"
                          hint="Dietary needs, accessibility, celebrations, flexible date ideas — anything that helps us plan."
                        >
                          <Textarea
                            id="lead-requests"
                            rows={5}
                            value={specialRequests}
                            onChange={(event) => setSpecialRequests(event.target.value)}
                            placeholder="Tell us anything we should know."
                          />
                        </FormRow>
                      </div>

                      <fieldset className="rounded-card border border-border p-4 sm:p-5">
                        <legend className="px-1 text-sm font-semibold text-foreground">
                          Emergency contact <span className="font-normal text-foreground-muted">(optional)</span>
                        </legend>
                        <p className="text-xs text-foreground-muted">
                          Someone we can reach if needed while you are travelling.
                        </p>
                        <div className="mt-3 grid gap-5 sm:grid-cols-2">
                          <FormRow label="Contact name" htmlFor="emergency-name">
                            <Input
                              id="emergency-name"
                              value={emergencyName}
                              onChange={(event) => setEmergencyName(event.target.value)}
                              autoComplete="off"
                            />
                          </FormRow>
                          <FormRow label="Contact phone" htmlFor="emergency-phone">
                            <Input
                              id="emergency-phone"
                              type="tel"
                              value={emergencyPhone}
                              onChange={(event) => setEmergencyPhone(event.target.value)}
                              autoComplete="off"
                            />
                          </FormRow>
                        </div>
                      </fieldset>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Step 6 — Review */}
              {step === 6 && destination ? (
                <div>
                  <StepHeading
                    eyebrow="Step 6 · Review"
                    title="Review your request"
                    description="Check everything below before sending. You can go back and edit any step."
                  />

                  <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] xl:items-start">
                  <div className="overflow-hidden rounded-card border border-border">
                    {[
                      {
                        label: "Destination",
                        value: `${destination.name}, ${destination.country}`,
                        target: 1,
                      },
                      {
                        label: "Trip",
                        value: isCustom ? "Custom trip — designed with our team" : selectedPackage?.name ?? "—",
                        target: 1,
                      },
                      { label: "Dates", value: dateLabel, target: 2 },
                      { label: "Travellers", value: travellersLabel, target: 3 },
                      {
                        label: "Options",
                        value:
                          quote && quote.selectedOptions.length
                            ? quote.selectedOptions.map((option) => option.name).join(", ")
                            : "None selected",
                        target: 4,
                      },
                      {
                        label: "Lead traveller",
                        value: `${leadName || "—"} · ${leadEmail || "—"} · ${leadPhone || "—"} · ${country || "—"}`,
                        target: 5,
                      },
                    ].map((row, index) => (
                      <div
                        key={row.label}
                        className={cn(
                          "flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-5",
                          index > 0 && "border-t border-border",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-foreground-muted">{row.label}</p>
                          <p className="mt-0.5 text-sm font-medium text-foreground">{row.value}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStep(row.target)}
                          className="w-fit shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                    ))}
                    {specialRequests.trim() ? (
                      <div className="border-t border-border p-4 sm:px-5">
                        <p className="text-xs font-medium text-foreground-muted">Special requests</p>
                        <p className="mt-0.5 whitespace-pre-line text-sm text-foreground">{specialRequests.trim()}</p>
                      </div>
                    ) : null}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-base font-semibold text-foreground">Estimated quotation</h3>
                      <CurrencyToggle currency={currency} onChange={setCurrency} />
                    </div>
                    <div className="mt-4">
                      {quoteLoading && !quote ? (
                        <QuoteSkeleton />
                      ) : quote ? (
                        <QuoteBreakdown pricing={quote} settings={settings} />
                      ) : (
                        <Alert variant="warning">
                          {quoteError ?? "The estimate is not available yet. Go back and check your trip details."}
                        </Alert>
                      )}
                    </div>

                  <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-card border border-border bg-surface-muted p-4">
                    <input
                      type="checkbox"
                      checked={accepted}
                      onChange={(event) => setAccepted(event.target.checked)}
                      className="mt-0.5 size-4 shrink-0 accent-[var(--color-primary)]"
                    />
                    <span className="text-sm leading-relaxed text-foreground">
                      I understand this is a <strong className="font-semibold">booking request</strong>, not a confirmed
                      booking. Sacred Destination will review it and send a quotation. No payment is collected online.
                    </span>
                  </label>
                  </div>
                  </div>
                </div>
              ) : null}
            </motion.div>
          </AnimatePresence>


        </div>


      </div>
    </div>
  );
}

function StepHeading({
  eyebrow: _eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div>
      <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted">{description}</p>
    </div>
  );
}

function CurrencyToggle({
  currency,
  onChange,
}: {
  currency: CurrencyCode;
  onChange: (currency: CurrencyCode) => void;
}) {
  return (
    <div className="inline-flex rounded-pill border border-border bg-surface-muted p-1" role="group" aria-label="Display currency">
      {(["USD", "NPR"] as const).map((code) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          aria-pressed={currency === code}
          className={cn(
            "rounded-pill px-3 py-1 text-xs font-semibold transition-colors",
            currency === code
              ? "bg-surface text-foreground shadow-card"
              : "text-foreground-muted hover:text-foreground",
          )}
        >
          {code}
        </button>
      ))}
    </div>
  );
}

function QuoteSkeleton() {
  return (
    <div className="space-y-3" aria-label="Preparing estimate">
      <div className="h-3.5 w-3/4 animate-pulse rounded-pill bg-surface-muted" />
      <div className="h-3.5 w-1/2 animate-pulse rounded-pill bg-surface-muted" />
      <div className="h-px bg-border" />
      <div className="h-4 w-2/3 animate-pulse rounded-pill bg-surface-muted" />
      <div className="h-8 w-1/2 animate-pulse rounded-field bg-surface-muted" />
    </div>
  );
}

export type { QuoteLineItem };
