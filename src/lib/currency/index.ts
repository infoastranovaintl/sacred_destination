import Decimal from "decimal.js";
import type { CurrencyCode } from "@/types/booking";

export const SUPPORTED_CURRENCIES: CurrencyCode[] = ["USD", "NPR"];

export type CurrencySettingsValues = {
  defaultCurrency: CurrencyCode;
  nprPerUsd: string;
  nprSymbol: string;
  usdSymbol: string;
  decimalPlaces: number;
  roundingMode: string;
};

export const DEFAULT_CURRENCY_SETTINGS: CurrencySettingsValues = {
  defaultCurrency: "USD",
  nprPerUsd: "134.5",
  nprSymbol: "NPR",
  usdSymbol: "$",
  decimalPlaces: 2,
  roundingMode: "half_up",
};

function roundingConstant(mode: string): Decimal.Rounding {
  switch (mode) {
    case "up":
      return Decimal.ROUND_UP;
    case "down":
      return Decimal.ROUND_DOWN;
    default:
      return Decimal.ROUND_HALF_UP;
  }
}

export function roundMoney(value: Decimal.Value, mode = "half_up"): Decimal {
  return new Decimal(value).toDecimalPlaces(2, roundingConstant(mode));
}

/** Convert an amount between USD and NPR using the configured NPR-per-USD rate. */
export function convertCurrency(
  amount: Decimal.Value,
  from: CurrencyCode,
  to: CurrencyCode,
  nprPerUsd: Decimal.Value,
  roundingMode = "half_up",
): Decimal {
  const value = new Decimal(amount);
  if (from === to) return roundMoney(value, roundingMode);
  const rate = new Decimal(nprPerUsd);
  if (!rate.isFinite() || rate.lte(0)) {
    throw new Error("Invalid exchange rate configured.");
  }
  if (from === "USD" && to === "NPR") return roundMoney(value.mul(rate), roundingMode);
  return roundMoney(value.div(rate), roundingMode);
}

export function toMoneyString(value: Decimal.Value): string {
  return new Decimal(value).toFixed(2);
}

export function getCurrencySymbol(currency: CurrencyCode, settings?: Partial<CurrencySettingsValues>): string {
  if (currency === "USD") return settings?.usdSymbol ?? "$";
  return settings?.nprSymbol ?? "NPR";
}

export function formatMoney(
  amount: string | number,
  currency: CurrencyCode,
  settings?: Partial<CurrencySettingsValues>,
): string {
  const decimals = settings?.decimalPlaces ?? 2;
  const numeric = Number(amount);
  const safe = Number.isFinite(numeric) ? numeric : 0;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
  const symbol = getCurrencySymbol(currency, settings);
  return currency === "USD" ? `${symbol}${formatted}` : `${symbol} ${formatted}`;
}

export function formatMoneyCompact(amount: string | number, currency: CurrencyCode): string {
  const numeric = Number(amount);
  const symbol = currency === "USD" ? "$" : "NPR ";
  return `${symbol}${new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(numeric || 0)}`;
}

export function isCurrencyCode(value: string): value is CurrencyCode {
  return value === "USD" || value === "NPR";
}

export function formatPriceRange(
  pricePerPerson: string,
  currency: CurrencyCode,
  settings?: Partial<CurrencySettingsValues>,
): string {
  return formatMoney(pricePerPerson, currency, settings);
}
