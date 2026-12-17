/** Shared booking/quotation types safe to import from client and server code. */

export type CurrencyCode = "NPR" | "USD";

export type QuoteLineItem = {
  key: string;
  label: string;
  description?: string;
  quantity: number;
  unitAmount: string;
  amount: string;
  kind: "package" | "option" | "adjustment";
};

export type PricingSnapshot = {
  currency: CurrencyCode;
  baseCurrency: CurrencyCode;
  exchangeRate: string;
  packageName: string;
  packageSlug: string | null;
  destinationName: string;
  destinationSlug: string | null;
  durationDays: number | null;
  durationNights: number | null;
  adults: number;
  children: number;
  infants: number;
  departureDate: string | null;
  returnDate: string | null;
  dateFlexible: boolean;
  departureId: string | null;
  selectedOptions: Array<{
    optionId: string;
    name: string;
    category: string;
    pricingUnit: string;
    unitPrice: string;
    currency: string;
    quantity: number;
    lineTotal: string;
  }>;
  lineItems: QuoteLineItem[];
  baseSubtotal: string;
  baseOptionsTotal: string;
  baseTotal: string;
  subtotal: string;
  optionsTotal: string;
  total: string;
  isCustomQuote: boolean;
  rateUsed: string;
  calculatedAt: string;
};

export type BookingRequestSnapshot = PricingSnapshot & {
  leadName: string;
  leadEmail: string;
  leadPhone: string;
  country: string;
  specialRequests: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  source: "online" | "manual";
};

export type BookingSnapshot = BookingRequestSnapshot;

export type QuoteResult = {
  ok: true;
  pricing: PricingSnapshot;
} | {
  ok: false;
  error: string;
  field?: string;
};

export type BookingStatus =
  | "draft"
  | "pending_review"
  | "under_review"
  | "quotation_sent"
  | "awaiting_customer_response"
  | "confirmed"
  | "in_preparation"
  | "completed"
  | "cancelled"
  | "rejected";
