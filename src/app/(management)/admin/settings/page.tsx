import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listSiteSettingsForAdmin } from "@/server/repositories/admin-repository";
import { updateSiteSettingsFormAction } from "@/server/actions/admin-content-actions";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.SETTINGS_MANAGE, "/admin/settings");
  const sp = await searchParams;
  const settings = await listSiteSettingsForAdmin();
  return (
    <div>
      <PageHeader eyebrow="Settings" title="Site settings" description="Manage global website content and contact details." />
      <Flash searchParams={sp} />
      <Panel title="Global settings" description="These values appear across the public website.">
        <form action={updateSiteSettingsFormAction} className="space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            {settings.map((setting) => {
              const value = typeof setting.value === "string" ? setting.value : JSON.stringify(setting.value ?? "");
              const isLong = setting.key.toLowerCase().includes("intro") || setting.key.toLowerCase().includes("description") || setting.key.toLowerCase().includes("address");
              return (
                <div key={setting.key} className={isLong ? "md:col-span-2 space-y-1.5" : "space-y-1.5"}>
                  <Label htmlFor={`setting-${setting.key}`}>{setting.key.replaceAll(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}</Label>
                  {isLong ? (
                    <Textarea id={`setting-${setting.key}`} name={setting.key} defaultValue={value} rows={3} />
                  ) : (
                    <Input id={`setting-${setting.key}`} name={setting.key} defaultValue={value} />
                  )}
                </div>
              );
            })}
          </div>
          <Button type="submit">Save settings</Button>
        </form>
      </Panel>
    </div>
  );
}
