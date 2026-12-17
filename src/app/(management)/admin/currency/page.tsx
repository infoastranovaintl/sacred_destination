import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { getAdminCurrencyRow } from "@/server/repositories/admin-repository";
import { updateCurrencyFormAction } from "@/server/actions/admin-ops-actions";

export const dynamic = "force-dynamic";

export default async function AdminCurrencyPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.CURRENCY_MANAGE, "/admin/currency");
  const sp = await searchParams;
  const row = await getAdminCurrencyRow();
  return (
    <div>
      <PageHeader eyebrow="Currency" title="Currency & rates" description="Manage the USD/NPR exchange rate used for estimates. No online payments are collected." />
      <Flash searchParams={sp} />
      <div className="max-w-2xl">
        <Panel title="Exchange rate" description="Set the rate used to convert trip estimates between USD and NPR.">
          <form action={updateCurrencyFormAction} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="nprPerUsd">1 USD = NPR</Label><Input id="nprPerUsd" name="nprPerUsd" type="number" step="0.01" min="1" defaultValue={row?.nprPerUsd ?? ""} required /></div>
              <div className="space-y-1.5"><Label htmlFor="defaultCurrency">Default currency</Label><Input id="defaultCurrency" name="defaultCurrency" defaultValue={row?.defaultCurrency ?? "USD"} required /></div>
              <div className="space-y-1.5"><Label htmlFor="nprSymbol">NPR symbol</Label><Input id="nprSymbol" name="nprSymbol" defaultValue={row?.nprSymbol ?? "NPR"} /></div>
              <div className="space-y-1.5"><Label htmlFor="usdSymbol">USD symbol</Label><Input id="usdSymbol" name="usdSymbol" defaultValue={row?.usdSymbol ?? "$"} /></div>
              <div className="space-y-1.5"><Label htmlFor="decimalPlaces">Decimal places</Label><Input id="decimalPlaces" name="decimalPlaces" type="number" min="0" max="4" defaultValue={row?.decimalPlaces ?? 2} /></div>
              <div className="space-y-1.5"><Label htmlFor="roundingMode">Rounding mode</Label><Input id="roundingMode" name="roundingMode" defaultValue={row?.roundingMode ?? "half_up"} /></div>
            </div>
            <p className="text-xs leading-relaxed text-foreground-muted">Last updated: {row?.updatedAt ? new Date(row.updatedAt).toLocaleString() : "—"}</p>
            <Button type="submit">Save settings</Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
