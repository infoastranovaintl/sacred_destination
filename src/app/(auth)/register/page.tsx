import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/forms/auth-forms";
import { getCurrentUser } from "@/lib/auth/session";
import { homeForRoles } from "@/lib/permissions";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = buildMetadata({
  title: "Create an account",
  description: "Create a Sacred Destination travel account to save places, request trips and follow quotations.",
  path: "/register",
  noIndex: true,
});

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(homeForRoles(user.roles));
  const next = typeof sp.next === "string" ? sp.next : undefined;
  return <RegisterForm next={next} />;
}
