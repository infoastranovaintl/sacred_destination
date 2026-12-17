import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { ENQUIRY_STATUS_LABELS, PERMISSIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { getAdminEnquiry, listStaff } from "@/server/repositories/admin-repository";
import { addEnquiryNoteFormAction, updateEnquiryFormAction } from "@/server/actions/admin-ops-actions";

export const dynamic = "force-dynamic";

export default async function AdminEnquiryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission(PERMISSIONS.ENQUIRIES_MANAGE, "/admin/enquiries");
  const { id } = await params;
  const sp = await searchParams;
  const [data, staff] = await Promise.all([getAdminEnquiry(id), listStaff()]);
  if (!data) notFound();
  const { enquiry, destinationName, assignedName, notes } = data;

  return (
    <div>
      <div className="mb-4">
        <Link href="/admin/enquiries" className="inline-flex items-center gap-2 text-sm font-medium text-foreground-muted hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to enquiries
        </Link>
      </div>
      <PageHeader
        eyebrow="Contact enquiry"
        title={enquiry.subject}
        description={`From ${enquiry.name} · ${formatDateTime(enquiry.createdAt)}`}
      />
      <Flash searchParams={sp} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
        <div className="min-w-0 space-y-6">
          <Panel title="Message" description="Sent through the public contact form.">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground-muted">
              <a href={`mailto:${enquiry.email}`} className="inline-flex items-center gap-1.5 text-primary hover:underline">
                <Mail className="size-4" aria-hidden="true" /> {enquiry.email}
              </a>
              {enquiry.phone ? (
                <a href={`tel:${enquiry.phone}`} className="inline-flex items-center gap-1.5 hover:text-foreground">
                  <Phone className="size-4" aria-hidden="true" /> {enquiry.phone}
                </a>
              ) : null}
            </div>
            <p className="mt-4 whitespace-pre-wrap break-words rounded-card border border-border bg-surface-muted/40 p-4 text-sm leading-relaxed text-foreground">
              {enquiry.message}
            </p>
            <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <div><dt className="text-foreground-muted">Destination</dt><dd className="mt-1 font-medium text-foreground">{destinationName ?? "—"}</dd></div>
              <div><dt className="text-foreground-muted">Assigned to</dt><dd className="mt-1 font-medium text-foreground">{assignedName ?? "Unassigned"}</dd></div>
              <div><dt className="text-foreground-muted">Status</dt><dd className="mt-1 font-medium text-foreground">{ENQUIRY_STATUS_LABELS[enquiry.status] ?? enquiry.status}</dd></div>
              <div><dt className="text-foreground-muted">Last updated</dt><dd className="mt-1 font-medium text-foreground">{formatDateTime(enquiry.updatedAt)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Internal notes" description="Only staff can see these notes.">
            <form action={addEnquiryNoteFormAction} className="space-y-3">
              <input type="hidden" name="id" value={enquiry.id} />
              <div className="space-y-1.5">
                <Label htmlFor="note-body">Add a note</Label>
                <Textarea id="note-body" name="body" rows={3} required placeholder="Record follow-up details…" />
              </div>
              <Button type="submit" variant="secondary">Add note</Button>
            </form>
            <div className="mt-5 space-y-3 border-t border-border pt-4">
              {notes.length ? notes.map((row) => (
                <div key={row.note.id} className="rounded-card border border-border bg-surface-muted/40 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-foreground">{row.authorName ?? "Staff"}</p>
                    <p className="text-xs text-foreground-muted">{formatDateTime(row.note.createdAt)}</p>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-foreground-muted">{row.note.body}</p>
                </div>
              )) : <p className="text-sm text-foreground-muted">No internal notes yet.</p>}
            </div>
          </Panel>
        </div>

        <Panel title="Manage enquiry" description="Update status and assign a team member.">
          <form action={updateEnquiryFormAction} className="space-y-4">
            <input type="hidden" name="id" value={enquiry.id} />
            <div className="space-y-1.5">
              <Label htmlFor="status">Status</Label>
              <SelectField
                id="status"
                name="status"
                defaultValue={enquiry.status}
                options={Object.entries(ENQUIRY_STATUS_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assignedTo">Assigned to</Label>
              <SelectField
                id="assignedTo"
                name="assignedTo"
                defaultValue={enquiry.assignedTo ?? ""}
                options={[
                  { value: "", label: "Unassigned" },
                  ...staff.map((member) => ({ value: member.id, label: `${member.fullName} (${member.email})` })),
                ]}
              />
            </div>
            <Button type="submit">Save changes</Button>
          </form>
          <div className="mt-6 border-t border-border pt-5">
            <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`Re: ${enquiry.subject}`)}`} className="text-sm font-medium text-primary hover:underline">
              Reply by email →
            </a>
          </div>
        </Panel>
      </div>
    </div>
  );
}
