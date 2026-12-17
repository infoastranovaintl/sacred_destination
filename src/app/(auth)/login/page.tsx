import { redirect } from "next/navigation";
import { LoginForm } from "@/components/forms/auth-forms";
import { getCurrentUser } from "@/lib/auth/session";
import { homeForRoles } from "@/lib/permissions";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Sign in",
  description: "Sign in to your Sacred Destination account to manage trips, quotations and saved places.",
  path: "/login",
  noIndex: true,
});

function first(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; verified?: string }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const next = first(sp.next);
  if (user) {
    const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : homeForRoles(user.roles);
    redirect(safeNext);
  }
  return <LoginForm next={next} reset={sp.reset === "1"} verified={sp.verified === "1"} />;
}
