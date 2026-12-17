import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { getAdminSupportTicket } from "@/server/repositories/admin-repository";
import { replySupportFormAction, updateSupportTicketFormAction } from "@/server/actions/admin-ops-actions";

export const dynamic = "force-dynamic";

export default async function AdminSupportDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.SUPPORT_MANAGE, "/admin/support");
  const { id } = await params;
  const sp = await searchParams;
  const data = await getAdminSupportTicket(id);
  if (!data) notFound();
  const { ticket, customerName, customerEmail, bookingReference, messages } = data;

  return (
    <div>
      <div className="mb-4"><Link href="/admin/support" className="inline-flex items-center gap-2 text-sm font-medium text-foreground-muted hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> Back to support</Link></div>
      <PageHeader eyebrow="Support ticket" title={ticket.subject} description={`${ticket.ticketNumber} · ${customerName} (${customerEmail})${bookingReference ? ` · Booking ${bookingReference}` : ""}`} />
      <Flash searchParams={sp} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
        <Panel title="Conversation" description="Messages between the customer and the team.">
          <div className="space-y-4">
            {messages.length ? messages.map((row) => {
              const isStaff = row.message.senderId !== data.customerId;
              return (
              <div key={row.message.id} className={`rounded-card border p-4 ${isStaff ? "border-primary/20 bg-primary-soft/20" : "border-border bg-surface-muted/40"}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-foreground">{row.senderName ?? (isStaff ? "Team" : "Customer")}</p>
                  <p className="text-xs text-foreground-muted">{formatDateTime(row.message.createdAt)}</p>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground-muted">{row.message.body}</p>
              </div>
            );
            }) : <p className="text-sm text-foreground-muted">No messages yet.</p>}
          </div>

          <form action={replySupportFormAction} className="mt-6 space-y-3 border-t border-border pt-5">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <div className="space-y-1.5">
              <Label htmlFor="body">Reply to customer</Label>
              <Textarea id="body" name="body" rows={5} required placeholder="Write a helpful reply..." />
            </div>
            <Button type="submit">Send reply</Button>
          </form>
        </Panel>

        <Panel title="Ticket details" description="Update status and priority.">
          <form action={updateSupportTicketFormAction} className="space-y-4">
            <input type="hidden" name="ticketId" value={ticket.id} />
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <SelectField
                id="status"
                name="status"
                defaultValue={ticket.status}
                options={["open", "in_progress", "waiting_customer", "resolved", "closed"].map((s) => ({ value: s, label: s.replaceAll("_", " ") }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="priority">Priority</Label>
              <SelectField
                id="priority"
                name="priority"
                defaultValue={ticket.priority}
                options={["low", "normal", "high", "urgent"].map((s) => ({ value: s, label: s }))}
              />
            </div>
            <Button type="submit" variant="secondary">Update ticket</Button>
          </form>
          <dl className="mt-6 space-y-3 border-t border-border pt-5 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-foreground-muted">Customer</dt><dd className="text-right font-medium text-foreground">{customerName}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-foreground-muted">Email</dt><dd className="text-right text-foreground">{customerEmail}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-foreground-muted">Booking</dt><dd className="text-right text-foreground">{bookingReference ?? "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-foreground-muted">Created</dt><dd className="text-right text-foreground">{formatDateTime(ticket.createdAt)}</dd></div>
          </dl>
        </Panel>
      </div>
    </div>
  );
}
