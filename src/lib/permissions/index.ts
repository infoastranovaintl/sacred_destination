import type { BookingStatus } from "@/types/booking";

export const ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  MANAGER: "manager",
  BOOKING_STAFF: "booking_staff",
  CUSTOMER: "customer",
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_DEFINITIONS: Array<{
  name: RoleName;
  label: string;
  description: string;
}> = [
  {
    name: ROLES.SUPER_ADMIN,
    label: "Super Admin",
    description: "Full access, staff and role management, configuration and audit logs.",
  },
  {
    name: ROLES.ADMIN,
    label: "Admin",
    description: "Website content, packages, destinations, media, bookings and reports.",
  },
  {
    name: ROLES.MANAGER,
    label: "Manager",
    description: "Oversees bookings, enquiries, support and operational reports.",
  },
  {
    name: ROLES.BOOKING_STAFF,
    label: "Booking Staff",
    description: "Reviews booking requests, creates manual bookings and manages quotations.",
  },
  {
    name: ROLES.CUSTOMER,
    label: "Customer",
    description: "Plans trips, tracks booking requests, saves items and contacts support.",
  },
];

export const PERMISSIONS = {
  ADMIN_ACCESS: "admin.access",
  DASHBOARD_VIEW: "dashboard.view",
  CMS_MANAGE: "cms.manage",
  DESTINATIONS_MANAGE: "destinations.manage",
  PACKAGES_MANAGE: "packages.manage",
  BOOKINGS_VIEW: "bookings.view",
  BOOKINGS_MANAGE: "bookings.manage",
  BOOKINGS_ASSIGN: "bookings.assign",
  QUOTATIONS_MANAGE: "quotations.manage",
  ENQUIRIES_MANAGE: "enquiries.manage",
  SUPPORT_MANAGE: "support.manage",
  REVIEWS_MODERATE: "reviews.moderate",
  TESTIMONIALS_MANAGE: "testimonials.manage",
  BLOG_MANAGE: "blog.manage",
  PAGES_MANAGE: "pages.manage",
  MEDIA_MANAGE: "media.manage",
  USERS_VIEW: "users.view",
  USERS_MANAGE: "users.manage",
  ROLES_MANAGE: "roles.manage",
  CURRENCY_MANAGE: "currency.manage",
  REPORTS_VIEW: "reports.view",
  AUDIT_VIEW: "audit.view",
  SETTINGS_MANAGE: "settings.manage",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PERMISSION_DEFINITIONS: Array<{ key: PermissionKey; description: string }> = [
  { key: PERMISSIONS.ADMIN_ACCESS, description: "Access the management area." },
  { key: PERMISSIONS.DASHBOARD_VIEW, description: "View the management overview." },
  { key: PERMISSIONS.CMS_MANAGE, description: "Edit homepage sections and site settings." },
  { key: PERMISSIONS.DESTINATIONS_MANAGE, description: "Create, edit, publish and archive destinations." },
  { key: PERMISSIONS.PACKAGES_MANAGE, description: "Create, edit, price, publish and archive packages." },
  { key: PERMISSIONS.BOOKINGS_VIEW, description: "View booking requests and customer details." },
  { key: PERMISSIONS.BOOKINGS_MANAGE, description: "Update booking status, notes and travellers." },
  { key: PERMISSIONS.BOOKINGS_ASSIGN, description: "Assign booking requests to staff." },
  { key: PERMISSIONS.QUOTATIONS_MANAGE, description: "Create and send quotations." },
  { key: PERMISSIONS.ENQUIRIES_MANAGE, description: "Handle contact enquiries and follow-ups." },
  { key: PERMISSIONS.SUPPORT_MANAGE, description: "Reply to customer support tickets." },
  { key: PERMISSIONS.REVIEWS_MODERATE, description: "Approve, reject and feature customer reviews." },
  { key: PERMISSIONS.TESTIMONIALS_MANAGE, description: "Manage curated testimonials." },
  { key: PERMISSIONS.BLOG_MANAGE, description: "Create, edit and publish travel stories." },
  { key: PERMISSIONS.PAGES_MANAGE, description: "Edit legal and informational pages." },
  { key: PERMISSIONS.MEDIA_MANAGE, description: "Upload and manage media files." },
  { key: PERMISSIONS.USERS_VIEW, description: "View customer and staff accounts." },
  { key: PERMISSIONS.USERS_MANAGE, description: "Activate, deactivate and manage users within role limits." },
  { key: PERMISSIONS.ROLES_MANAGE, description: "Assign roles and permissions." },
  { key: PERMISSIONS.CURRENCY_MANAGE, description: "Manage currency settings and exchange rates." },
  { key: PERMISSIONS.REPORTS_VIEW, description: "View reports and export CSV files." },
  { key: PERMISSIONS.AUDIT_VIEW, description: "View the audit log." },
  { key: PERMISSIONS.SETTINGS_MANAGE, description: "Edit site settings." },
];

const ADMIN_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.ADMIN_ACCESS,
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.CMS_MANAGE,
  PERMISSIONS.DESTINATIONS_MANAGE,
  PERMISSIONS.PACKAGES_MANAGE,
  PERMISSIONS.BOOKINGS_VIEW,
  PERMISSIONS.BOOKINGS_MANAGE,
  PERMISSIONS.BOOKINGS_ASSIGN,
  PERMISSIONS.QUOTATIONS_MANAGE,
  PERMISSIONS.ENQUIRIES_MANAGE,
  PERMISSIONS.SUPPORT_MANAGE,
  PERMISSIONS.REVIEWS_MODERATE,
  PERMISSIONS.TESTIMONIALS_MANAGE,
  PERMISSIONS.BLOG_MANAGE,
  PERMISSIONS.PAGES_MANAGE,
  PERMISSIONS.MEDIA_MANAGE,
  PERMISSIONS.USERS_VIEW,
  PERMISSIONS.USERS_MANAGE,
  PERMISSIONS.CURRENCY_MANAGE,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.AUDIT_VIEW,
  PERMISSIONS.SETTINGS_MANAGE,
];

const MANAGER_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.ADMIN_ACCESS,
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.BOOKINGS_VIEW,
  PERMISSIONS.BOOKINGS_MANAGE,
  PERMISSIONS.BOOKINGS_ASSIGN,
  PERMISSIONS.QUOTATIONS_MANAGE,
  PERMISSIONS.ENQUIRIES_MANAGE,
  PERMISSIONS.SUPPORT_MANAGE,
  PERMISSIONS.REVIEWS_MODERATE,
  PERMISSIONS.USERS_VIEW,
  PERMISSIONS.REPORTS_VIEW,
  PERMISSIONS.AUDIT_VIEW,
];

const STAFF_PERMISSIONS: PermissionKey[] = [
  PERMISSIONS.ADMIN_ACCESS,
  PERMISSIONS.DASHBOARD_VIEW,
  PERMISSIONS.BOOKINGS_VIEW,
  PERMISSIONS.BOOKINGS_MANAGE,
  PERMISSIONS.QUOTATIONS_MANAGE,
  PERMISSIONS.ENQUIRIES_MANAGE,
  PERMISSIONS.SUPPORT_MANAGE,
];

export const ROLE_PERMISSION_MAP: Record<RoleName, PermissionKey[]> = {
  super_admin: PERMISSION_DEFINITIONS.map((p) => p.key),
  admin: ADMIN_PERMISSIONS,
  manager: MANAGER_PERMISSIONS,
  booking_staff: STAFF_PERMISSIONS,
  customer: [],
};

export const ROLE_HOME: Record<RoleName, string> = {
  super_admin: "/admin",
  admin: "/admin",
  manager: "/manager",
  booking_staff: "/staff",
  customer: "/dashboard",
};

export const STAFF_ROLE_NAMES: RoleName[] = ["super_admin", "admin", "manager", "booking_staff"];

export function isStaffRole(role: string): boolean {
  return (STAFF_ROLE_NAMES as string[]).includes(role);
}

export function hasPermission(granted: readonly string[], required: string): boolean {
  return granted.includes(required);
}

export function hasAnyPermission(granted: readonly string[], required: readonly string[]): boolean {
  return required.some((permission) => granted.includes(permission));
}

export function primaryRoleFor(roles: readonly string[]): RoleName {
  for (const role of ["super_admin", "admin", "manager", "booking_staff", "customer"] as RoleName[]) {
    if (roles.includes(role)) return role;
  }
  return "customer";
}

export function homeForRoles(roles: readonly string[]): string {
  return ROLE_HOME[primaryRoleFor(roles)];
}

/* ────────────────────────────── booking workflow ────────────────────────────── */

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  draft: "Draft",
  pending_review: "Pending Review",
  under_review: "Under Review",
  quotation_sent: "Quotation Sent",
  awaiting_customer_response: "Awaiting Customer Response",
  confirmed: "Confirmed",
  in_preparation: "In Preparation",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

export type BookingBadgeVariant = "neutral" | "primary" | "accent" | "success" | "warning" | "danger" | "info";

export const BOOKING_STATUS_BADGE: Record<BookingStatus, BookingBadgeVariant> = {
  draft: "neutral",
  pending_review: "warning",
  under_review: "info",
  quotation_sent: "primary",
  awaiting_customer_response: "accent",
  confirmed: "success",
  in_preparation: "info",
  completed: "success",
  cancelled: "danger",
  rejected: "danger",
};

/** Allowed forward workflow transitions. Agency staff confirm manually; nothing auto-confirms. */
export const BOOKING_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  draft: ["pending_review", "cancelled"],
  pending_review: ["under_review", "rejected", "cancelled"],
  under_review: ["quotation_sent", "awaiting_customer_response", "confirmed", "rejected", "cancelled"],
  quotation_sent: ["awaiting_customer_response", "confirmed", "rejected", "cancelled"],
  awaiting_customer_response: ["quotation_sent", "confirmed", "cancelled", "rejected"],
  confirmed: ["in_preparation", "cancelled"],
  in_preparation: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  rejected: [],
};

export function allowedNextStatuses(from: BookingStatus): BookingStatus[] {
  return BOOKING_TRANSITIONS[from] ?? [];
}

export function canTransitionBooking(from: BookingStatus, to: BookingStatus): boolean {
  return allowedNextStatuses(from).includes(to);
}

export const QUOTATION_STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  sent: "Sent to customer",
  accepted: "Accepted by customer",
  declined: "Changes requested",
  superseded: "Superseded",
};

export const BOOKING_SOURCE_LABELS: Record<string, string> = {
  online: "Online request",
  manual: "Manual booking",
};

export const SUPPORT_STATUS_LABELS: Record<string, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting_customer: "Waiting for customer",
  resolved: "Resolved",
  closed: "Closed",
};

export const ENQUIRY_STATUS_LABELS: Record<string, string> = {
  new: "New",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  pending: "Pending moderation",
  approved: "Approved",
  rejected: "Rejected",
};
