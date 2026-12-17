import Decimal from "decimal.js";
import {
  convertCurrency,
  roundMoney,
  toMoneyString,
  type CurrencySettingsValues,
} from "@/lib/currency";
import type { CurrencyCode, PricingSnapshot, QuoteLineItem } from "@/types/booking";

export type PricingOptionInput = {
  id: string;
  name: string;
  category: string;
  price: string;
  currency: CurrencyCode;
  pricingUnit: string;
  isActive: boolean;
  sortOrder?: number;
};

export type PricingRowInput = {
  currency: CurrencyCode;
  pricePerPerson: string;
  childPricePerPerson: string | null;
  infantPricePerPerson: string;
  isActive: boolean;
};

export type QuoteEngineInput = {
  pkg: {
    id: string;
    name: string;
    slug: string;
    durationDays: number;
    durationNights: number;
    minTravellers: number;
    maxTravellers: number;
    pricing: PricingRowInput[];
    options: PricingOptionInput[];
  };
  destination: { name: string; slug: string };
  currency: CurrencyCode;
  adults: number;
  children: number;
  infants: number;
  selectedOptionIds: string[];
  departureDate: string | null;
  returnDate: string | null;
  dateFlexible: boolean;
  departureId: string | null;
  settings: CurrencySettingsValues;
};

export const SINGLE_SELECT_OPTION_CATEGORIES = ["accommodation", "room", "transport", "guide"] as const;
export const MULTI_SELECT_OPTION_CATEGORIES = ["activity", "service"] as const;

export const OPTION_CATEGORY_LABELS: Record<string, string> = {
  accommodation: "Accommodation",
  room: "Room type",
  transport: "Transport",
  guide: "Guide & hosting",
  activity: "Activities",
  service: "Extra services",
};

export const OPTION_CATEGORY_HELP: Record<string, string> = {
  accommodation: "Choose one style of stay.",
  room: "Choose how you would like to room.",
  transport: "Choose how you would like to move.",
  guide: "Choose the level of hosting you prefer.",
  activity: "Add as many activities as you like.",
  service: "Add optional services to your trip.",
};

export class PricingError extends Error {
  field?: string;
  constructor(message: string, field?: string) {
    super(message);
    this.name = "PricingError";
    this.field = field;
  }
}

/**
 * Pure, deterministic quote calculation. All amounts use decimal.js and are
 * rounded to 2 decimal places according to the configured rounding mode.
 */
export function calculatePricing(input: QuoteEngineInput): PricingSnapshot {
  const { pkg, currency, adults, children, infants, settings } = input;
  const mode = settings.roundingMode;
  const rate = new Decimal(settings.nprPerUsd);

  if (!Number.isInteger(adults) || adults < 1) throw new PricingError("At least one adult is required.", "adults");
  if (!Number.isInteger(children) || children < 0) throw new PricingError("Children must be zero or more.", "children");
  if (!Number.isInteger(infants) || infants < 0) throw new PricingError("Infants must be zero or more.", "infants");

  const totalTravellers = adults + children + infants;
  if (totalTravellers < pkg.minTravellers) {
    throw new PricingError(`This trip requires at least ${pkg.minTravellers} traveller${pkg.minTravellers === 1 ? "" : "s"}.`, "travellers");
  }
  if (totalTravellers > pkg.maxTravellers) {
    throw new PricingError(`This trip accepts up to ${pkg.maxTravellers} travellers.`, "travellers");
  }

  const activePricing = pkg.pricing.filter((row) => row.isActive);
  if (activePricing.length === 0) {
    throw new PricingError("This trip does not have active pricing yet. Please contact us.");
  }
  const baseRow =
    activePricing.find((row) => row.currency === currency) ??
    activePricing.find((row) => row.currency === "USD") ??
    activePricing[0];
  const baseCurrency = baseRow.currency;

  const toBase = (amount: Decimal.Value, from: CurrencyCode) =>
    convertCurrency(amount, from, baseCurrency, rate, mode);
  const toDisplay = (amount: Decimal.Value, from: CurrencyCode) =>
    convertCurrency(amount, from, currency, rate, mode);

  /* Package price lines */
  const baseLineItems: QuoteLineItem[] = [];
  const displayLineItems: QuoteLineItem[] = [];

  const adultBaseUnit = roundMoney(baseRow.pricePerPerson, mode);
  const adultDisplayUnit = toDisplay(adultBaseUnit, baseCurrency);
  baseLineItems.push({
    key: "adults",
    label: `Adult traveller × ${adults}`,
    description: `${pkg.durationDays} days / ${pkg.durationNights} nights`,
    quantity: adults,
    unitAmount: toMoneyString(adultBaseUnit),
    amount: toMoneyString(adultBaseUnit.mul(adults)),
    kind: "package",
  });
  displayLineItems.push({
    ...baseLineItems[0],
    unitAmount: toMoneyString(adultDisplayUnit),
    amount: toMoneyString(adultDisplayUnit.mul(adults)),
  });

  if (children > 0) {
    const childUnitBase = roundMoney(
      baseRow.childPricePerPerson ?? new Decimal(baseRow.pricePerPerson).mul(0.75),
      mode,
    );
    const childUnitDisplay = toDisplay(childUnitBase, baseCurrency);
    baseLineItems.push({
      key: "children",
      label: `Child traveller × ${children}`,
      description: "Age 2–11, sharing with adults",
      quantity: children,
      unitAmount: toMoneyString(childUnitBase),
      amount: toMoneyString(childUnitBase.mul(children)),
      kind: "package",
    });
    displayLineItems.push({
      ...baseLineItems[baseLineItems.length - 1],
      unitAmount: toMoneyString(childUnitDisplay),
      amount: toMoneyString(childUnitDisplay.mul(children)),
    });
  }

  if (infants > 0) {
    const infantUnitBase = roundMoney(baseRow.infantPricePerPerson ?? 0, mode);
    const infantUnitDisplay = toDisplay(infantUnitBase, baseCurrency);
    baseLineItems.push({
      key: "infants",
      label: `Infant traveller × ${infants}`,
      description: "Under 2 years, no separate bed",
      quantity: infants,
      unitAmount: toMoneyString(infantUnitBase),
      amount: toMoneyString(infantUnitBase.mul(infants)),
      kind: "package",
    });
    displayLineItems.push({
      ...baseLineItems[baseLineItems.length - 1],
      unitAmount: toMoneyString(infantUnitDisplay),
      amount: toMoneyString(infantUnitDisplay.mul(infants)),
      kind: "package",
    });
  }

  const baseSubtotal = baseLineItems.reduce((sum, item) => sum.add(item.amount), new Decimal(0));
  const displaySubtotal = displayLineItems.reduce((sum, item) => sum.add(item.amount), new Decimal(0));

  /* Options: validate ownership, active state and single-select categories */
  const activeOptions = pkg.options
    .filter((option) => option.isActive)
    .slice()
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const optionById = new Map(activeOptions.map((option) => [option.id, option]));
  const requestedIds = [...new Set(input.selectedOptionIds)];

  for (const optionId of requestedIds) {
    if (!optionById.has(optionId)) {
      throw new PricingError("One of the selected options is not available for this trip.", "selectedOptionIds");
    }
  }

  const selectedIds = new Set(requestedIds);
  for (const category of SINGLE_SELECT_OPTION_CATEGORIES) {
    const inCategory = activeOptions.filter((option) => option.category === category);
    if (!inCategory.length) continue;
    const chosen = inCategory.filter((option) => selectedIds.has(option.id));
    if (chosen.length > 1) {
      throw new PricingError(`Choose only one option for ${OPTION_CATEGORY_LABELS[category] ?? category}.`, "selectedOptionIds");
    }
    if (chosen.length === 0) {
      const included = inCategory.find((option) => Number(option.price) === 0);
      if (included) selectedIds.add(included.id);
    }
  }

  const selectedOptions: PricingSnapshot["selectedOptions"] = [];
  const paidTravellers = adults + children;

  for (const option of activeOptions) {
    if (!selectedIds.has(option.id)) continue;
    const quantity = option.pricingUnit === "per_booking" ? 1 : paidTravellers;
    const baseUnit = toBase(option.price, option.currency);
    const displayUnit = toDisplay(option.price, option.currency);
    const baseTotal = baseUnit.mul(quantity);
    const displayTotal = displayUnit.mul(quantity);

    baseLineItems.push({
      key: `option:${option.id}`,
      label: option.name,
      description: OPTION_CATEGORY_LABELS[option.category] ?? option.category,
      quantity,
      unitAmount: toMoneyString(baseUnit),
      amount: toMoneyString(baseTotal),
      kind: "option",
    });
    displayLineItems.push({
      key: `option:${option.id}`,
      label: option.name,
      description: `${OPTION_CATEGORY_LABELS[option.category] ?? option.category}${option.pricingUnit === "per_booking" ? " · per booking" : " · per traveller"}`,
      quantity,
      unitAmount: toMoneyString(displayUnit),
      amount: toMoneyString(displayTotal),
      kind: "option",
    });
    selectedOptions.push({
      optionId: option.id,
      name: option.name,
      category: option.category,
      pricingUnit: option.pricingUnit,
      unitPrice: toMoneyString(displayUnit),
      currency,
      quantity,
      lineTotal: toMoneyString(displayTotal),
    });
  }

  const baseOptionsTotal = baseLineItems
    .filter((item) => item.kind === "option")
    .reduce((sum, item) => sum.add(item.amount), new Decimal(0));
  const displayOptionsTotal = displayLineItems
    .filter((item) => item.kind === "option")
    .reduce((sum, item) => sum.add(item.amount), new Decimal(0));

  return {
    currency,
    baseCurrency,
    exchangeRate: toMoneyString(rate),
    packageName: pkg.name,
    packageSlug: pkg.slug,
    destinationName: input.destination.name,
    destinationSlug: input.destination.slug,
    durationDays: pkg.durationDays,
    durationNights: pkg.durationNights,
    adults,
    children,
    infants,
    departureDate: input.dateFlexible ? null : input.departureDate,
    returnDate: input.dateFlexible ? null : input.returnDate,
    dateFlexible: input.dateFlexible,
    departureId: input.departureId,
    selectedOptions,
    lineItems: displayLineItems,
    baseSubtotal: toMoneyString(baseSubtotal),
    baseOptionsTotal: toMoneyString(baseOptionsTotal),
    baseTotal: toMoneyString(baseSubtotal.add(baseOptionsTotal)),
    subtotal: toMoneyString(displaySubtotal),
    optionsTotal: toMoneyString(displayOptionsTotal),
    total: toMoneyString(displaySubtotal.add(displayOptionsTotal)),
    isCustomQuote: false,
    rateUsed: toMoneyString(rate),
    calculatedAt: new Date().toISOString(),
  };
}

/** Custom trips are quoted manually; the system records the request without inventing a price. */
export function buildCustomPricingSnapshot(input: {
  destination: { name: string; slug: string };
  currency: CurrencyCode;
  adults: number;
  children: number;
  infants: number;
  departureDate: string | null;
  returnDate: string | null;
  dateFlexible: boolean;
  settings: CurrencySettingsValues;
}): PricingSnapshot {
  return {
    currency: input.currency,
    baseCurrency: input.currency,
    exchangeRate: toMoneyString(input.settings.nprPerUsd),
    packageName: "Custom trip",
    packageSlug: null,
    destinationName: input.destination.name,
    destinationSlug: input.destination.slug,
    durationDays: null,
    durationNights: null,
    adults: input.adults,
    children: input.children,
    infants: input.infants,
    departureDate: input.dateFlexible ? null : input.departureDate,
    returnDate: input.dateFlexible ? null : input.returnDate,
    dateFlexible: input.dateFlexible,
    departureId: null,
    selectedOptions: [],
    lineItems: [],
    baseSubtotal: "0.00",
    baseOptionsTotal: "0.00",
    baseTotal: "0.00",
    subtotal: "0.00",
    optionsTotal: "0.00",
    total: "0.00",
    isCustomQuote: true,
    rateUsed: toMoneyString(input.settings.nprPerUsd),
    calculatedAt: new Date().toISOString(),
  };
}
