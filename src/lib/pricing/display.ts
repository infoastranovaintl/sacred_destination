import { convertCurrency, toMoneyString, type CurrencySettingsValues } from "@/lib/currency";
import type { CurrencyCode } from "@/types/booking";

export type PricingDisplayRow = {
  currency: CurrencyCode;
  pricePerPerson: string;
  childPricePerPerson: string | null;
  infantPricePerPerson: string;
  isActive: boolean;
};

export type DisplayPrice = {
  currency: CurrencyCode;
  amount: string;
  sourceCurrency: CurrencyCode;
  sourceAmount: string;
  converted: boolean;
};

/**
 * Returns the price per person to show in the requested currency.
 * Uses an explicit pricing row when present, otherwise converts using the
 * configured exchange rate. (Booking totals are always recalculated server-side.)
 */
export function resolveDisplayPrice(
  pricing: PricingDisplayRow[],
  currency: CurrencyCode,
  settings: Pick<CurrencySettingsValues, "nprPerUsd" | "roundingMode">,
): DisplayPrice | null {
  const active = pricing.filter((row) => row.isActive);
  if (!active.length) return null;
  const direct = active.find((row) => row.currency === currency);
  if (direct) {
    return {
      currency,
      amount: toMoneyString(direct.pricePerPerson),
      sourceCurrency: direct.currency,
      sourceAmount: toMoneyString(direct.pricePerPerson),
      converted: false,
    };
  }
  const source = active.find((row) => row.currency === "USD") ?? active[0];
  const converted = convertCurrency(source.pricePerPerson, source.currency, currency, settings.nprPerUsd, settings.roundingMode);
  return {
    currency,
    amount: toMoneyString(converted),
    sourceCurrency: source.currency,
    sourceAmount: toMoneyString(source.pricePerPerson),
    converted: true,
  };
}
