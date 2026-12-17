import type { QuoteLineItem } from "./booking";

export type TrustIndicator = {
  number: string;
  title: string;
  description: string;
};

export type StoryFeature = {
  title: string;
  description: string;
};

export type SiteSettingsMap = {
  brandName: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerIntro: string;
  instagramUrl: string;
  facebookUrl: string;
  pinterestUrl: string;
  linkedinUrl: string;
  newsletterTitle: string;
  newsletterDescription: string;
  currencyNote: string;
};

export type QuoteLine = QuoteLineItem;
