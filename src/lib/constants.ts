export const TRAVEL_CATEGORIES = [
  "Couples",
  "Family",
  "Solo",
  "Adventure",
  "Cultural",
  "Luxury",
  "Trekking",
] as const;

export type TravelCategory = (typeof TRAVEL_CATEGORIES)[number];

export const TRAVELLER_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12] as const;

export const COUNTRIES = [
  "Australia",
  "Bangladesh",
  "Canada",
  "China",
  "France",
  "Germany",
  "India",
  "Indonesia",
  "Japan",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Singapore",
  "South Korea",
  "Spain",
  "Switzerland",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Other",
] as const;

export const OPTION_CATEGORY_ORDER = ["accommodation", "room", "transport", "guide", "activity", "service"] as const;
