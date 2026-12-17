import { PageHeader } from "@/components/customer/page-header";
import { Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";
import { listRolesWithPermissions } from "@/server/repositories/admin-repository";

export const dynamic = "force-dynamic";

export default async function AdminRolesPage() {
  await requirePermission(PERMISSIONS.USERS_VIEW, "/admin/roles");
  const roles = await listRolesWithPermissions();
  return (
    <div>
      <PageHeader eyebrow="Roles & access" title="Roles and permissions" description="See which permissions each role has. Role assignment is managed per user." />
      <div className="grid gap-6 xl:grid-cols-2">
        {roles.map((item) => (
          <Panel key={item.role.id} title={item.role.label} description={`${item.role.name} · ${item.userCount} user(s)`}>
            <div className="flex flex-wrap gap-2">
              {item.permissionKeys.length ? item.permissionKeys.map((key) => (
                <span key={key} className="inline-flex rounded-pill bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground">{key}</span>
              )) : <p className="text-sm text-foreground-muted">No permissions assigned.</p>}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
