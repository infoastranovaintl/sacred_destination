import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormRow, Input, Textarea } from "@/components/ui/input";
import { DatePicker } from "@/components/ui/date-picker";
import { SelectField } from "@/components/ui/select-field";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel, type SearchParamsRecord } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { COUNTRIES } from "@/lib/constants";
import { formatMoney } from "@/lib/currency";
import { PERMISSIONS } from "@/lib/permissions";
import { createManualBookingFormAction } from "@/server/actions/admin-booking-actions";
import { getDb } from "@/db";
import { packageOptions, packagePricing, packages, destinations, packageCategories } from "@/db/schema";
import { asc, eq, and } from "drizzle-orm";
import { getCurrencySettings } from "@/server/services/settings-service";
import { listAllDestinationOptions, listStaff } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function NewManualBookingPage({ searchParams }: { searchParams: Promise<SearchParamsRecord> }) {
  await requirePermission(PERMISSIONS.BOOKINGS_MANAGE, "/admin/bookings/new");
  const sp = await searchParams;
  const [destinationOptions, staff, settings] = await Promise.all([listAllDestinationOptions(), listStaff(), getCurrencySettings()]);
  const db = await getDb();
  const [packageRows, pricingRows, optionRows] = await Promise.all([
    db
      .select({ id: packages.id, name: packages.name, destinationId: packages.destinationId, destinationName: destinations.name, status: packages.status, allowCustomDates: packages.allowCustomDates, minTravellers: packages.minTravellers, maxTravellers: packages.maxTravellers })
      .from(packages)
      .innerJoin(destinations, eq(destinations.id, packages.destinationId))
      .where(and(eq(packages.status, "published"), eq(destinations.status, "published")))
      .orderBy(asc(packages.name)),
    db.select().from(packagePricing).where(eq(packagePricing.isActive, true)),
    db.select().from(packageOptions).where(eq(packageOptions.isActive, true)).orderBy(asc(packageOptions.sortOrder)),
  ]);
  const optionsByPackage = new Map<string, typeof optionRows>();
  for (const option of optionRows) {
    const list = optionsByPackage.get(option.packageId) ?? [];
    list.push(option);
    optionsByPackage.set(option.packageId, list);
  }

  void packageCategories;

  return (
    <div>
      <Link href="/admin/bookings" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All bookings
      </Link>
      <div className="mt-5">
        <PageHeader
          eyebrow="Manual booking"
          title="Create a booking for a traveller"
          description="Use this when a customer books by phone, email or in person. The estimate is calculated by the same pricing engine as online requests. No payment is collected here."
        />
      </div>
      <Flash searchParams={sp} />

      <Alert variant="info" className="mb-6">
        <span className="flex items-start gap-2">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold">How totals work:</strong> the total is estimated from the selected package, dates, travellers and options in {settings.defaultCurrency === "NPR" ? "NPR or USD" : "USD or NPR"}. Custom trips start with an estimate of zero and need line items when you send the quotation. Every booking starts as a Draft or Pending Review — a manager or staff member confirms it manually.
          </span>
        </span>
      </Alert>

      <form action={createManualBookingFormAction} className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Panel title="Trip">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormRow label="Destination" htmlFor="mb-destination" required>
                <SelectField
                  id="mb-destination"
                  name="destinationId"
                  defaultValue=""
                  required
                  options={[
                    { value: "", label: "Choose a destination" },
                    ...destinationOptions.map((destination) => ({
                      value: destination.id,
                      label: `${destination.name}, ${destination.country}${destination.status !== "published" ? ` (${destination.status})` : ""}`,
                    })),
                  ]}
                />
              </FormRow>
              <FormRow label="Travel package (optional)" htmlFor="mb-package" hint="Leave empty for a custom trip to the chosen destination.">
                <SelectField
                  id="mb-package"
                  name="packageId"
                  defaultValue=""
                  options={[
                    { value: "", label: "Custom trip — quoted by hand" },
                    ...packageRows.map((pkg) => ({ value: pkg.id, label: `${pkg.name} · ${pkg.destinationName}` })),
                  ]}
                />
              </FormRow>
            </div>

            <fieldset className="mt-6">
              <legend className="text-sm font-semibold text-foreground">Travel dates</legend>
              <p className="mt-0.5 text-xs leading-relaxed text-foreground-muted">
                Choose dates, or tick “flexible”. Scheduled-only packages may need dates that match an open departure; if the estimate cannot be calculated you will see a clear message.
              </p>
              <div className="mt-3 grid gap-5 sm:grid-cols-2">
                <FormRow label="Departure date" htmlFor="mb-departure">
                  <DatePicker id="mb-departure" name="departureDate" placeholder="Select departure date" />
                </FormRow>
                <FormRow label="Return date" htmlFor="mb-return">
                  <DatePicker id="mb-return" name="returnDate" placeholder="Select return date" />
                </FormRow>
              </div>
              <label className="mt-4 flex items-center gap-2.5 text-sm text-foreground">
                <input type="checkbox" name="dateFlexible" className="size-4 accent-[var(--color-primary)]" /> Dates are flexible — agree dates with the traveller later
              </label>
            </fieldset>

            <div className="mt-6 grid gap-5 sm:grid-cols-4">
              <FormRow label="Currency" htmlFor="mb-currency">
                <SelectField
                  id="mb-currency"
                  name="currency"
                  defaultValue={settings.defaultCurrency}
                  options={[
                    { value: "USD", label: "USD" },
                    { value: "NPR", label: "NPR" },
                  ]}
                />
              </FormRow>
              <FormRow label="Adults" htmlFor="mb-adults" required>
                <Input id="mb-adults" name="adults" type="number" min={1} max={20} defaultValue={1} required />
              </FormRow>
              <FormRow label="Children" htmlFor="mb-children">
                <Input id="mb-children" name="children" type="number" min={0} max={20} defaultValue={0} />
              </FormRow>
              <FormRow label="Infants" htmlFor="mb-infants">
                <Input id="mb-infants" name="infants" type="number" min={0} max={10} defaultValue={0} />
              </FormRow>
            </div>

            {packageRows.some((pkg) => (optionsByPackage.get(pkg.id) ?? []).length > 0) ? (
              <fieldset className="mt-6">
                <legend className="text-sm font-semibold text-foreground">Options <span className="font-normal text-foreground-muted">(optional)</span></legend>
                <p className="mt-0.5 text-xs text-foreground-muted">Only options that belong to the selected package are included in the estimate.</p>
                <div className="mt-3 max-h-80 space-y-4 overflow-y-auto rounded-field border border-border bg-background p-4">
                  {packageRows.map((pkg) => {
                    const options = optionsByPackage.get(pkg.id) ?? [];
                    if (!options.length) return null;
                    return (
                      <div key={pkg.id}>
                        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">{pkg.name}</p>
                        <ul className="mt-2 space-y-1.5">
                          {options.map((option) => (
                            <li key={option.id}>
                              <label className="flex cursor-pointer items-start gap-2.5 text-sm text-foreground">
                                <input type="checkbox" name="selectedOptionIds" value={option.id} className="mt-0.5 size-4 accent-[var(--color-primary)]" />
                                <span>
                                  {option.name} <span className="text-xs text-foreground-muted">({option.category.replace(/_/g, " ")} · {formatMoney(option.price, option.currency, settings)} {option.pricingUnit === "per_booking" ? "per booking" : "per traveller"})</span>
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </fieldset>
            ) : null}
          </Panel>

          <Panel title="Lead traveller">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormRow label="Full name" htmlFor="mb-lead-name" required>
                <Input id="mb-lead-name" name="leadName" required autoComplete="off" />
              </FormRow>
              <FormRow label="Email address" htmlFor="mb-lead-email" hint="Quotation emails and the confirmation link are sent here." required>
                <Input id="mb-lead-email" name="leadEmail" type="email" required autoComplete="off" />
              </FormRow>
              <FormRow label="Phone number" htmlFor="mb-lead-phone" required>
                <Input id="mb-lead-phone" name="leadPhone" type="tel" required autoComplete="off" />
              </FormRow>
              <FormRow label="Country of residence" htmlFor="mb-country" required>
                <SelectField
                  id="mb-country"
                  name="country"
                  defaultValue="Nepal"
                  required
                  options={COUNTRIES.map((country) => ({ value: country, label: country }))}
                />
              </FormRow>
              <FormRow label="Emergency contact name" htmlFor="mb-emergency-name" className="sm:col-span-1">
                <Input id="mb-emergency-name" name="emergencyContactName" autoComplete="off" />
              </FormRow>
              <FormRow label="Emergency contact phone" htmlFor="mb-emergency-phone">
                <Input id="mb-emergency-phone" name="emergencyContactPhone" type="tel" autoComplete="off" />
              </FormRow>
            </div>
            <div className="mt-5">
              <FormRow label="Special requests & notes for the trip" htmlFor="mb-requests" hint="Visible to the customer in their booking details and summary.">
                <Textarea id="mb-requests" name="specialRequests" rows={4} placeholder="Dietary needs, room preferences, celebrations, accessibility needs…" />
              </FormRow>
            </div>
          </Panel>
        </div>

        <aside className="space-y-6 xl:sticky xl:top-24">
          <Panel title="Workflow">
            <div className="space-y-5">
              <FormRow label="Initial status" htmlFor="mb-initial-status" hint="Draft keeps the booking internal until you are ready to review it.">
                <SelectField
                  id="mb-initial-status"
                  name="initialStatus"
                  defaultValue="pending_review"
                  options={[
                    { value: "pending_review", label: "Pending Review — ready for the team" },
                    { value: "draft", label: "Draft — internal only" },
                  ]}
                />
              </FormRow>
              <FormRow label="Assign to (optional)" htmlFor="mb-assigned">
                <SelectField
                  id="mb-assigned"
                  name="assignedTo"
                  defaultValue=""
                  options={[
                    { value: "", label: "Leave unassigned" },
                    ...staff.map((member) => ({ value: member.id, label: `${member.fullName} · ${member.email}` })),
                  ]}
                />
              </FormRow>
              <Button type="submit" size="lg" className="w-full">Create booking</Button>
              <p className="text-xs leading-relaxed text-foreground-muted">
                For a registered customer with the same email, the booking is linked to their account automatically and they receive an in-app notification.
              </p>
            </div>
          </Panel>
        </aside>
      </form>
    </div>
  );
}
