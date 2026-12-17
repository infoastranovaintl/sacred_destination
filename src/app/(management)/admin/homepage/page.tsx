import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listHomepageSectionsForAdmin } from "@/server/repositories/admin-repository";
import { updateHomepageSectionFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminHomepagePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.CMS_MANAGE, "/admin/homepage");
  const sp = await searchParams;
  const sections = await listHomepageSectionsForAdmin();
  return (
    <div>
      <PageHeader eyebrow="Homepage" title="Homepage sections" description="Edit the content shown on the public homepage." />
      <Flash searchParams={sp} />
      <div className="space-y-6">
        {sections.map((section) => (
          <Panel key={section.id} title={section.sectionKey.replaceAll("_", " ")} description={`Section key: ${section.sectionKey}`}>
            <form action={updateHomepageSectionFormAction} className="space-y-4">
              <input type="hidden" name="id" value={section.id} />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1.5"><Label htmlFor={`eyebrow-${section.id}`}>Eyebrow</Label><Input id={`eyebrow-${section.id}`} name="eyebrow" defaultValue={section.eyebrow ?? ""} /></div>
                <div className="space-y-1.5"><Label htmlFor={`title-${section.id}`}>Title</Label><Input id={`title-${section.id}`} name="title" defaultValue={section.title ?? ""} /></div>
                <div className="space-y-1.5 md:col-span-2"><Label htmlFor={`subtitle-${section.id}`}>Subtitle</Label><Textarea id={`subtitle-${section.id}`} name="subtitle" defaultValue={section.subtitle ?? ""} rows={2} /></div>
                <div className="space-y-1.5"><Label htmlFor={`ctaLabel-${section.id}`}>CTA label</Label><Input id={`ctaLabel-${section.id}`} name="ctaLabel" defaultValue={section.ctaLabel ?? ""} /></div>
                <div className="space-y-1.5"><Label htmlFor={`ctaUrl-${section.id}`}>CTA link</Label><Input id={`ctaUrl-${section.id}`} name="ctaUrl" defaultValue={section.ctaUrl ?? ""} /></div>
                <div className="space-y-1.5 md:col-span-2"><Label htmlFor={`body-${section.id}`}>Body</Label><Textarea id={`body-${section.id}`} name="body" defaultValue={section.body ?? ""} rows={4} /></div>
              </div>
              <input type="hidden" name="isPublishedPresent" value="1" />
              <label className="flex items-center gap-2.5 text-sm text-foreground">
                <input type="checkbox" name="isPublished" defaultChecked={section.isPublished} className="size-4 accent-[var(--color-primary)]" /> Published on the homepage
              </label>
              <Button type="submit" variant="secondary">Save section</Button>
            </form>
          </Panel>
        ))}
        {sections.length === 0 ? <Panel><p className="text-sm text-foreground-muted">No homepage sections found.</p></Panel> : null}
      </div>
    </div>
  );
}
