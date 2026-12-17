import { PageHeader } from "@/components/customer/page-header";
import { Panel, StatCard } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatMoney } from "@/lib/currency";
import { getReportData } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  await requirePermission(PERMISSIONS.REPORTS_VIEW, "/admin/reports");
  const data = await getReportData();
  const totalBookings = data.bookings.length;
  const confirmed = data.bookings.filter((b) => ["confirmed","in_preparation","completed"].includes(b.status));
  const pending = data.bookings.filter((b) => ["pending_review","under_review","quotation_sent","awaiting_customer_response"].includes(b.status));
  const revenueByCurrency = new Map<string, number>();
  for (const b of confirmed) revenueByCurrency.set(b.currency, (revenueByCurrency.get(b.currency) ?? 0) + Number(b.total));

  return (
    <div>
      <PageHeader eyebrow="Reports" title="Reports & insights" description="A practical snapshot of bookings, users, reviews, and operations." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total bookings" value={totalBookings} hint="All booking records" tone="primary" />
        <StatCard label="In progress" value={pending.length} hint="Requests awaiting action" tone="warning" />
        <StatCard label="Confirmed/completed" value={confirmed.length} hint="Trips confirmed by the team" tone="success" />
        <StatCard label="Total users" value={data.totalUsers} hint="Registered accounts" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Confirmed value" description="Estimated totals (not online payments).">
          {revenueByCurrency.size ? (
            <ul className="space-y-3">
              {Array.from(revenueByCurrency.entries()).map(([currency, total]) => (
                <li key={currency} className="flex items-center justify-between rounded-field border border-border bg-background px-4 py-3">
                  <span className="text-sm font-medium text-foreground-muted">{currency}</span>
                  <span className="text-lg font-bold text-foreground">{formatMoney(total, currency as "USD" | "NPR")}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-foreground-muted">No confirmed booking value yet.</p>}
        </Panel>

        <Panel title="Operations" description="Support, enquiries, and reviews.">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-field border border-border bg-background p-4"><p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Published destinations</p><p className="mt-2 text-2xl font-bold text-foreground">{data.publishedDestinations}</p></div>
            <div className="rounded-field border border-border bg-background p-4"><p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Reviews</p><p className="mt-2 text-sm text-foreground">{data.reviews.map(r => `${r.status}: ${r.count}`).join(" · ") || "No reviews"}</p></div>
            <div className="rounded-field border border-border bg-background p-4"><p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Support tickets</p><p className="mt-2 text-sm text-foreground">{data.support.map(r => `${r.status.replaceAll("_"," ")}: ${r.count}`).join(" · ") || "No tickets"}</p></div>
            <div className="rounded-field border border-border bg-background p-4"><p className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground-muted">Enquiries</p><p className="mt-2 text-sm text-foreground">{data.enquiries.map(r => `${r.status.replaceAll("_"," ")}: ${r.count}`).join(" · ") || "No enquiries"}</p></div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
