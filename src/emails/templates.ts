/** Reusable transactional email templates. Inline styles only; no external assets. */

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function layout(title: string, bodyHtml: string, appUrl: string): string {
  return `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head>
  <body style="margin:0;padding:24px;background:#F1F5F7;font-family:Poppins,Arial,sans-serif;color:#102A35;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:24px;overflow:hidden;border:1px solid #D9E3E8;">
      <tr><td style="padding:28px 32px 8px;">
        <p style="margin:0;font-size:14px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#C94352;">Sacred Destination</p>
      </td></tr>
      <tr><td style="padding:8px 32px 28px;font-size:15px;line-height:1.7;">
        ${bodyHtml}
        <p style="margin:28px 0 0;font-size:13px;color:#556973;">Sacred Destination &middot; <a href="${appUrl}" style="color:#2C6E77;">${escapeHtml(appUrl.replace(/^https?:\/\//, ""))}</a></p>
      </td></tr>
    </table>
  </body>
</html>`;
}

function button(label: string, url: string): string {
  return `<p style="margin:22px 0 0;"><a href="${escapeHtml(url)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:#C94352;color:#FFFFFF;text-decoration:none;font-weight:600;">${escapeHtml(label)}</a></p>`;
}

export type EmailTemplateName =
  | "verify_email"
  | "reset_password"
  | "welcome"
  | "booking_received"
  | "manual_booking_created"
  | "booking_status_changed"
  | "quotation_sent"
  | "support_reply"
  | "enquiry_received"
  | "contact_acknowledgement";

export type EmailTemplate = { subject: string; html: string };

export const emailTemplates: Record<
  EmailTemplateName,
  (data: Record<string, string>, appUrl: string) => EmailTemplate
> = {
  verify_email: (data, appUrl) => ({
    subject: "Verify your Sacred Destination email",
    html: layout(
      "Verify your email",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Welcome, ${escapeHtml(data.name ?? "traveller")}</h1>
       <p>Please confirm your email address so we can keep your booking updates and documents secure.</p>
       ${button("Verify email", data.url ?? `${appUrl}/verify-email`)}
       <p style="font-size:13px;color:#556973;">This link expires in 24 hours. If you did not create an account, you can ignore this message.</p>`,
      appUrl,
    ),
  }),
  reset_password: (data, appUrl) => ({
    subject: "Reset your Sacred Destination password",
    html: layout(
      "Reset password",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Reset your password</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, we received a request to reset your password.</p>
       ${button("Choose a new password", data.url ?? `${appUrl}/reset-password`)}
       <p style="font-size:13px;color:#556973;">This link expires in one hour. If you did not request a reset, no action is needed.</p>`,
      appUrl,
    ),
  }),
  welcome: (data, appUrl) => ({
    subject: "Your Sacred Destination account is ready",
    html: layout(
      "Account ready",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Your journey starts here</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, your account is ready. Save destinations, plan a trip and follow every booking request in one place.</p>
       ${button("Open your dashboard", `${appUrl}/dashboard`)}`,
      appUrl,
    ),
  }),
  booking_received: (data, appUrl) => ({
    subject: `We received your trip request ${data.reference ?? ""}`.trim(),
    html: layout(
      "Booking request received",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Your request is with our travel team</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, thank you for sharing your travel plans.</p>
       <p><strong>Reference:</strong> ${escapeHtml(data.reference ?? "")}<br><strong>Trip:</strong> ${escapeHtml(data.packageName ?? "Custom trip")}<br><strong>Status:</strong> Pending Review</p>
       <p>This is a booking request, not a confirmed booking. A travel specialist will review the details and send you a quotation.</p>
       ${data.url ? button("View your request", data.url) : ""}`,
      appUrl,
    ),
  }),
  manual_booking_created: (data, appUrl) => ({
    subject: `Your trip booking ${data.reference ?? ""} has been created`.trim(),
    html: layout(
      "Booking created",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">We have set up your booking</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, our team created booking <strong>${escapeHtml(data.reference ?? "")}</strong> for ${escapeHtml(data.packageName ?? "your trip")}.</p>
       <p>Current status: <strong>${escapeHtml(data.status ?? "Pending Review")}</strong>. Your specialist will contact you if anything else is needed.</p>
       ${data.url ? button("View booking", data.url) : ""}`,
      appUrl,
    ),
  }),
  booking_status_changed: (data, appUrl) => ({
    subject: `Booking ${data.reference ?? ""} update: ${data.status ?? "status changed"}`.trim(),
    html: layout(
      "Booking update",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Your booking status changed</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, booking <strong>${escapeHtml(data.reference ?? "")}</strong> is now <strong>${escapeHtml(data.status ?? "")}</strong>.</p>
       ${data.note ? `<p style="padding:12px 16px;background:#F1F5F7;border-radius:12px;">${escapeHtml(data.note)}</p>` : ""}
       ${data.url ? button("View booking details", data.url) : ""}`,
      appUrl,
    ),
  }),
  quotation_sent: (data, appUrl) => ({
    subject: `Your quotation for ${data.reference ?? "your trip"} is ready`,
    html: layout(
      "Quotation ready",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Your trip quotation is ready to review</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, we prepared a quotation for booking <strong>${escapeHtml(data.reference ?? "")}</strong>.</p>
       <p><strong>Estimated total:</strong> ${escapeHtml(data.total ?? "")}</p>
       <p>Sign in to review the full breakdown, accept the quotation, or ask for changes. A booking is only confirmed after our team reviews your response.</p>
       ${data.url ? button("Review quotation", data.url) : ""}`,
      appUrl,
    ),
  }),
  support_reply: (data, appUrl) => ({
    subject: `Update on your support request ${data.ticketNumber ?? ""}`.trim(),
    html: layout(
      "Support update",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">We replied to your support request</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, there is a new message on <strong>${escapeHtml(data.ticketNumber ?? "your ticket")}</strong>.</p>
       ${data.url ? button("Read the reply", data.url) : ""}`,
      appUrl,
    ),
  }),
  enquiry_received: (data, appUrl) => ({
    subject: `New website enquiry: ${data.subject ?? "General"}`,
    html: layout(
      "New enquiry",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">New enquiry from the website</h1>
       <p><strong>${escapeHtml(data.name ?? "")}</strong> (${escapeHtml(data.email ?? "")}) wrote:</p>
       <p style="padding:12px 16px;background:#F1F5F7;border-radius:12px;">${escapeHtml(data.message ?? "")}</p>
       ${data.url ? button("Open enquiries", data.url) : ""}`,
      appUrl,
    ),
  }),
  contact_acknowledgement: (data, appUrl) => ({
    subject: "We received your message",
    html: layout(
      "Message received",
      `<h1 style="margin:8px 0 12px;font-size:24px;line-height:1.3;">Thank you for writing to us</h1>
       <p>Hello ${escapeHtml(data.name ?? "traveller")}, our travel team has received your message and will reply shortly.</p>`,
      appUrl,
    ),
  }),
};
