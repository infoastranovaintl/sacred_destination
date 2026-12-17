import { OverviewView } from "@/components/admin/overview";
import { requirePermission } from "@/lib/auth/session";
import { PERMISSIONS } from "@/lib/permissions";

export const dynamic = "force-dynamic";

export default async function StaffHomePage() {
  const user = await requirePermission(PERMISSIONS.DASHBOARD_VIEW, "/staff");
  return <OverviewView user={user} workspace="staff" />;
}
