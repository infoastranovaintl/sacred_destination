import { z } from "zod";
import { isISODate, todayISO } from "@/lib/utils";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Enter a valid email address.")
  .max(255, "Email is too long.");

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(200),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Enter your full name.").max(160),
    email: emailSchema,
    phone: z.string().trim().max(40).optional().or(z.literal("")),
    country: z.string().trim().max(100).optional().or(z.literal("")),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(200, "Password is too long.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(10, "Reset link is invalid."),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(200)
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(8, "Use at least 8 characters.")
      .max(200)
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/[0-9]/, "Include at least one number."),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "New passwords do not match.",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(160),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  country: z.string().trim().max(100).optional().or(z.literal("")),
  bio: z.string().trim().max(600).optional().or(z.literal("")),
  emergencyContactName: z.string().trim().max(160).optional().or(z.literal("")),
  emergencyContactPhone: z.string().trim().max(40).optional().or(z.literal("")),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(160),
  email: emailSchema,
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  subject: z.string().trim().min(3, "Enter a subject.").max(200),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters).").max(4000),
  destinationId: z.string().uuid().optional().or(z.literal("")),
});

export const newsletterSchema = z.object({ email: emailSchema });

export const bookingRequestSchema = z
  .object({
    packageId: z.string().uuid().nullable().optional(),
    destinationId: z.string().uuid("Choose a destination."),
    departureId: z.string().uuid().nullable().optional(),
    currency: z.enum(["USD", "NPR"]),
    departureDate: z.string().optional().or(z.literal("")),
    returnDate: z.string().optional().or(z.literal("")),
    dateFlexible: z.boolean().default(false),
    adults: z.coerce.number().int().min(1, "At least one adult is required.").max(20),
    children: z.coerce.number().int().min(0).max(20),
    infants: z.coerce.number().int().min(0).max(10),
    selectedOptionIds: z.array(z.string().uuid()).max(20).default([]),
    leadName: z.string().trim().min(2, "Enter the lead traveller's full name.").max(160),
    leadEmail: emailSchema,
    leadPhone: z.string().trim().min(5, "Enter a phone number.").max(40),
    country: z.string().trim().min(2, "Enter your country.").max(100),
    specialRequests: z.string().trim().max(2000).optional().or(z.literal("")),
    emergencyContactName: z.string().trim().max(160).optional().or(z.literal("")),
    emergencyContactPhone: z.string().trim().max(40).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (!data.dateFlexible) {
      if (!data.departureDate || !isISODate(data.departureDate)) {
        ctx.addIssue({ code: "custom", path: ["departureDate"], message: "Choose a departure date." });
      }
      if (!data.returnDate || !isISODate(data.returnDate)) {
        ctx.addIssue({ code: "custom", path: ["returnDate"], message: "Choose a return date." });
      }
      if (data.departureDate && data.returnDate && data.returnDate < data.departureDate) {
        ctx.addIssue({ code: "custom", path: ["returnDate"], message: "Return date must be on or after departure." });
      }
      if (data.departureDate && data.departureDate < todayISO()) {
        ctx.addIssue({ code: "custom", path: ["departureDate"], message: "Departure date cannot be in the past." });
      }
    }
  });

export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;

export const quoteInputSchema = z.object({
  packageId: z.string().uuid().nullable().optional(),
  destinationId: z.string().uuid().nullable().optional(),
  departureId: z.string().uuid().nullable().optional(),
  currency: z.enum(["USD", "NPR"]),
  departureDate: z.string().optional().or(z.literal("")),
  returnDate: z.string().optional().or(z.literal("")),
  dateFlexible: z.boolean().default(false),
  adults: z.coerce.number().int().min(1).max(20),
  children: z.coerce.number().int().min(0).max(20),
  infants: z.coerce.number().int().min(0).max(10),
  selectedOptionIds: z.array(z.string().uuid()).max(20).default([]),
});

export type QuoteInput = z.infer<typeof quoteInputSchema>;

export const reviewSchema = z.object({
  bookingId: z.string().uuid("Choose a completed trip."),
  rating: z.number().int().min(1, "Choose a rating.").max(5),
  title: z.string().trim().min(3, "Add a short title.").max(160),
  body: z.string().trim().min(20, "Tell other travellers about your trip (at least 20 characters).").max(3000),
});

export const supportTicketSchema = z.object({
  subject: z.string().trim().min(3, "Add a subject.").max(200),
  category: z.enum(["booking", "documents", "trip", "account", "general"]),
  bookingId: z.string().uuid().optional().or(z.literal("")),
  message: z.string().trim().min(10, "Describe how we can help (at least 10 characters).").max(3000),
});

export const supportReplySchema = z.object({
  ticketId: z.string().uuid(),
  message: z.string().trim().min(1, "Write a message.").max(3000),
});

export const adminCurrencySchema = z.object({
  defaultCurrency: z.enum(["USD", "NPR"]),
  nprPerUsd: z.coerce.number().positive("Exchange rate must be greater than zero.").max(100000),
  nprSymbol: z.string().trim().min(1).max(10),
  usdSymbol: z.string().trim().min(1).max(10),
  decimalPlaces: z.coerce.number().int().min(0).max(2),
  roundingMode: z.enum(["half_up", "up", "down"]),
});

export const adminReviewDecisionSchema = z.object({
  reviewId: z.string().uuid(),
  decision: z.enum(["approved", "rejected", "pending"]),
  featured: z.coerce.boolean().optional(),
});

export function flattenZodErrors(error: z.ZodError): { message: string; field?: string } {
  const issue = error.issues[0];
  return {
    message: issue?.message ?? "Please check the form.",
    field: issue?.path?.join("."),
  };
}
