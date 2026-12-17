import { CustomerShell } from "@/components/layout/customer-shell";
import { requireUser } from "@/lib/auth/session";
import { ROLE_HOME } from "@/lib/permissions";
import { getUnreadNotificationCount } from "@/server/services/booking-service";

export const dynamic = "force-dynamic";

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/dashboard");
  const unreadCount = await getUnreadNotificationCount(user.id);
  const workspaceHref = user.primaryRole !== "customer" ? ROLE_HOME[user.primaryRole] : null;

  return (
    <CustomerShell
      user={{ fullName: user.fullName, email: user.email, avatarUrl: user.avatarUrl }}
      unreadCount={unreadCount}
      workspaceHref={workspaceHref}
    >
      {children}
    </CustomerShell>
  );
}
