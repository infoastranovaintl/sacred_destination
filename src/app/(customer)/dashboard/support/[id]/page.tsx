import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, LifeBuoy, MessageSquareText } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { SupportReplyForm } from "@/components/customer/support-forms";
import { requireUser } from "@/lib/auth/session";
import { SUPPORT_STATUS_LABELS } from "@/lib/permissions";
import { cn, formatDateTime } from "@/lib/utils";
import { getCustomerSupportTicket } from "@/server/repositories/customer-repository";

export const dynamic = "force-dynamic";

const CATEGORY_LABELS: Record<string, string> = {
  booking: "Booking & quotation",
  documents: "Documents",
  trip: "Trip planning",
  account: "Account",
  general: "General",
};

function statusVariant(status: string): "primary" | "info" | "accent" | "success" | "neutral" {
  if (status === "open") return "primary";
  if (status === "in_progress") return "info";
  if (status === "waiting_customer") return "accent";
  if (status === "resolved") return "success";
  return "neutral";
}

export default async function SupportTicketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string | string[] }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/support/${id}`);
  const sp = await searchParams;
  const detail = await getCustomerSupportTicket(user.id, id);
  if (!detail) notFound();
  const { ticket, bookingReference, assignedName, messages } = detail;
  const canReply = ticket.status !== "closed";

  return (
    <div>
      <Link href="/dashboard/support" className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground-muted transition-colors hover:text-primary">
        <ArrowLeft className="size-4" aria-hidden="true" /> All support requests
      </Link>

      <header className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-sm font-medium text-foreground-muted">{ticket.ticketNumber}</span>
            <Badge variant={statusVariant(ticket.status)}>{SUPPORT_STATUS_LABELS[ticket.status] ?? ticket.status}</Badge>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{ticket.subject}</h1>
        </div>
        {bookingReference ? (
          <p className="shrink-0 text-sm text-foreground-muted">Related booking: <strong className="font-semibold text-foreground">{bookingReference}</strong></p>
        ) : null}
      </header>

      {sp.created === "1" ? (
        <Alert variant="success" className="mt-5">
          Your support request has been created. Our team will reply in this thread, and you will receive a notification.
        </Alert>
      ) : null}

      <div className="mt-7 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="conversation" className="rounded-panel border border-border bg-surface shadow-card">
          <div className="flex items-center gap-2 border-b border-border px-5 py-4 sm:px-6">
            <MessageSquareText className="size-4 text-primary" aria-hidden="true" />
            <h2 id="conversation" className="text-base font-semibold text-foreground">Conversation</h2>
          </div>
          <div className="space-y-5 p-5 sm:p-6">
            {messages.map((message) => {
              const own = message.senderId === user.id;
              return (
                <div key={message.id} className={cn("flex flex-col", own ? "items-end" : "items-start")}>
                  <p className="mb-1.5 px-1 text-xs text-foreground-muted">
                    {own ? "You" : "Sacred Destination team"} · {formatDateTime(message.createdAt)}
                  </p>
                  <div
                    className={cn(
                      "max-w-[92%] whitespace-pre-line rounded-card px-4 py-3 text-sm leading-relaxed sm:max-w-[85%]",
                      own ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-border bg-background text-foreground",
                    )}
                  >
                    {message.body}
                  </div>
                </div>
              );
            })}
            {!messages.length ? <p className="text-sm text-foreground-muted">No messages yet.</p> : null}
          </div>
          <div className="border-t border-border p-5 sm:p-6">
            {canReply ? (
              <SupportReplyForm ticketId={ticket.id} />
            ) : (
              <Alert variant="info">
                This request is closed. If you need more help, start a new support request and our team will pick it up.
              </Alert>
            )}
          </div>
        </section>

        <aside className="rounded-card border border-border bg-surface p-5 shadow-card">
          <p className="flex items-center gap-2 text-base font-semibold text-foreground">
            <LifeBuoy className="size-4 text-primary" aria-hidden="true" /> Request details
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs font-medium text-foreground-muted">Topic</dt>
              <dd className="mt-0.5 text-foreground">{CATEGORY_LABELS[ticket.category] ?? "General"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">Status</dt>
              <dd className="mt-0.5 text-foreground">{SUPPORT_STATUS_LABELS[ticket.status] ?? ticket.status}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">Specialist</dt>
              <dd className="mt-0.5 text-foreground">{assignedName ?? "Our travel team"}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">Opened</dt>
              <dd className="mt-0.5 text-foreground">{formatDateTime(ticket.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-foreground-muted">Last update</dt>
              <dd className="mt-0.5 text-foreground">{formatDateTime(ticket.updatedAt)}</dd>
            </div>
          </dl>
          <p className="mt-4 border-t border-border pt-4 text-xs leading-relaxed text-foreground-muted">
            Replies from our team also create an in-app notification. Email copies are sent only when an email provider is
            configured.
          </p>
        </aside>
      </div>
    </div>
  );
}
