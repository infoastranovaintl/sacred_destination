import { ManagementShell } from "@/components/layout/management-shell";
import { requireAdminAccess } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Management workspace",
  robots: { index: false, follow: false },
};

export default async function ManagementLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminAccess();
  return (
    <ManagementShell
      user={{ id: user.id, fullName: user.fullName, email: user.email, avatarUrl: user.avatarUrl, primaryRole: user.primaryRole }}
      permissions={user.permissions}
    >
      {children}
    </ManagementShell>
  );
}
