import { Info } from "lucide-react";
import Decimal from "decimal.js";
import { formatMoney, type CurrencySettingsValues } from "@/lib/currency";
import type { PricingSnapshot } from "@/types/booking";
import { cn } from "@/lib/utils";

export function QuoteBreakdown({
  pricing,
  settings,
  compact = false,
  className,
}: {
  pricing: PricingSnapshot;
  settings?: Partial<CurrencySettingsValues>;
  compact?: boolean;
  className?: string;
}) {
  const money = (amount: string) => formatMoney(amount, pricing.currency, settings);
  const hasOptions = new Decimal(pricing.optionsTotal ?? "0").gt(0);
  const hasSubtotal = new Decimal(pricing.subtotal ?? "0").gt(0);

  return (
    <div className={cn("space-y-4", className)}>
      {pricing.isCustomQuote ? (
        <div className="rounded-field border border-border bg-surface-muted px-4 py-4 text-sm leading-relaxed text-foreground-muted">
          Custom trips are quoted by hand. Our travel team will review your dates, travellers and ideas, then send a
          detailed quotation for booking reference after review.
        </div>
      ) : (
        <>
          <ul className="space-y-3">
            {pricing.lineItems.map((item) => (
              <li key={item.key} className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {item.label}
                    {item.quantity > 1 && item.kind === "package" ? null : item.quantity > 1 ? <span className="font-normal text-foreground-muted"> × {item.quantity}</span> : null}
                  </p>
                  {!compact && item.description ? (
                    <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
                      {item.description}
                      {item.quantity > 1 ? ` · ${money(item.unitAmount)} each` : ""}
                    </p>
                  ) : null}
                </div>
                <p className="shrink-0 font-medium tabular-nums text-foreground">{money(item.amount)}</p>
              </li>
            ))}
          </ul>

          <div className="space-y-2 border-t border-border pt-4 text-sm">
            {hasSubtotal ? (
              <div className="flex items-center justify-between text-foreground-muted">
                <span>Package subtotal</span>
                <span className="tabular-nums">{money(pricing.subtotal)}</span>
              </div>
            ) : null}
            {hasOptions ? (
              <div className="flex items-center justify-between text-foreground-muted">
                <span>Selected options</span>
                <span className="tabular-nums">{money(pricing.optionsTotal)}</span>
              </div>
            ) : null}
            <div className="flex items-baseline justify-between gap-4 pt-1">
              <span className="font-semibold text-foreground">Estimated total</span>
              <span className="text-xl font-bold tracking-tight tabular-nums text-foreground">{money(pricing.total)}</span>
            </div>
            <p className="text-xs leading-relaxed text-foreground-muted">
              {formatMoney(pricing.total, pricing.currency, settings)} in {pricing.currency}.{" "}
              {pricing.baseCurrency !== pricing.currency
                ? `Converted at 1 ${pricing.baseCurrency} = ${Number(pricing.exchangeRate).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${pricing.currency}. `
                : ""}
              Final quotation is confirmed by our team.
            </p>
          </div>
        </>
      )}

      <p className={cn("flex items-start gap-2 rounded-field bg-surface-muted px-3.5 py-3 text-xs leading-relaxed text-foreground-muted", compact && "px-3 py-2.5")}>
        <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          This is an <strong className="font-semibold text-foreground">estimate</strong>, not a confirmed booking. No
          payment is taken online. Our team reviews every request and sends a quotation before anything is confirmed.
        </span>
      </p>
    </div>
  );
}
