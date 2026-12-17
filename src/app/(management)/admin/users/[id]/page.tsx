import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { PageHeader } from "@/components/customer/page-header";
import { Flash, Panel } from "@/components/admin/ui";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS, ROLE_DEFINITIONS } from "@/lib/permissions";
import { formatDateTime } from "@/lib/utils";
import { getAdminUser, listRolesWithPermissions } from "@/server/repositories/admin-repository";
import { updateUserRolesFormAction, updateUserStatusFormAction } from "@/server/actions/admin-ops-actions";

export const dynamic = "force-dynamic";

export default async function AdminUserDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePermission(PERMISSIONS.USERS_VIEW, "/admin/users");
  const { id } = await params;
  const sp = await searchParams;
  const [data, allRoles] = await Promise.all([getAdminUser(id), listRolesWithPermissions()]);
  if (!data) notFound();
  const { user, profile, roles, bookingCount, ticketCount } = data;

  return (
    <div>
      <div className="mb-4"><Link href="/admin/users" className="inline-flex items-center gap-2 text-sm font-medium text-foreground-muted hover:text-foreground"><ArrowLeft className="size-4" aria-hidden="true" /> Back to users</Link></div>
      <PageHeader eyebrow="User account" title={user.fullName} description={`${user.email}${user.phone ? ` · ${user.phone}` : ""}`} />
      <Flash searchParams={sp} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Panel title="Account details" description="Profile and account status.">
          <dl className="grid gap-4 sm:grid-cols-2 text-sm">
            <div><dt className="text-foreground-muted">Status</dt><dd className="mt-1 font-medium capitalize text-foreground">{user.status}</dd></div>
            <div><dt className="text-foreground-muted">Roles</dt><dd className="mt-1 font-medium text-foreground">{roles.map((r) => ROLE_DEFINITIONS.find((d) => d.name === r.name)?.label ?? r.name).join(", ") || "—"}</dd></div>
            <div><dt className="text-foreground-muted">Email verified</dt><dd className="mt-1 font-medium text-foreground">{user.emailVerifiedAt ? formatDateTime(user.emailVerifiedAt) : "Not verified"}</dd></div>
            <div><dt className="text-foreground-muted">Last login</dt><dd className="mt-1 font-medium text-foreground">{user.lastLoginAt ? formatDateTime(user.lastLoginAt) : "—"}</dd></div>
            <div><dt className="text-foreground-muted">Joined</dt><dd className="mt-1 font-medium text-foreground">{formatDateTime(user.createdAt)}</dd></div>
            <div><dt className="text-foreground-muted">Bookings</dt><dd className="mt-1 font-medium text-foreground">{bookingCount}</dd></div>
            <div><dt className="text-foreground-muted">Support tickets</dt><dd className="mt-1 font-medium text-foreground">{ticketCount}</dd></div>
            <div><dt className="text-foreground-muted">Country</dt><dd className="mt-1 font-medium text-foreground">{user.country ?? "—"}</dd></div>
            <div><dt className="text-foreground-muted">Bio</dt><dd className="mt-1 font-medium text-foreground">{profile?.bio ?? "—"}</dd></div>
          </dl>

          <form action={updateUserStatusFormAction} className="mt-6 border-t border-border pt-5 space-y-3">
            <input type="hidden" name="userId" value={user.id} />
            <div className="space-y-1.5">
              <Label htmlFor="status">Account status</Label>
              <SelectField
                id="status"
                name="status"
                defaultValue={user.status}
                options={["active", "disabled", "pending"].map((s) => ({ value: s, label: s }))}
              />
            </div>
            <Button type="submit" variant="secondary">Update status</Button>
          </form>
        </Panel>

        <Panel title="Roles & access" description="Assign roles for this user. Changes affect permissions immediately.">
          <form action={updateUserRolesFormAction} className="space-y-4">
            <input type="hidden" name="userId" value={user.id} />
            <div className="grid gap-3 sm:grid-cols-2">
              {allRoles.map(({ role }) => {
                const checked = roles.some((r) => r.id === role.id);
                return (
                  <label key={role.id} className="flex items-center gap-3 rounded-field border border-border bg-background px-3 py-3 text-sm">
                    <input type="checkbox" name="roleIds" value={role.id} defaultChecked={checked} className="size-4 accent-[var(--color-primary)]" />
                    <span className="font-medium text-foreground">{role.label ?? role.name}</span>
                  </label>
                );
              })}
            </div>
            <Button type="submit">Save roles</Button>
          </form>
        </Panel>
      </div>
    </div>
  );
}
