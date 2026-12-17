import { cache } from "react";
import { cookies, headers } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import {
  permissions as permissionsTable,
  rolePermissions,
  roles,
  sessions,
  userRoles,
  users,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { hasPermission, primaryRoleFor, type RoleName } from "@/lib/permissions";
import { generateToken, hashToken } from "./password";

export const SESSION_COOKIE = "sd_session";
const SESSION_DAYS = 30;

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  country: string | null;
  avatarUrl: string | null;
  status: "active" | "disabled" | "pending";
  emailVerifiedAt: Date | null;
  roles: RoleName[];
  permissions: string[];
  primaryRole: RoleName;
};

export type SessionMeta = { userAgent?: string | null; ipAddress?: string | null };

export async function createSession(userId: string, meta?: SessionMeta): Promise<void> {
  const db = await getDb();
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    userAgent: meta?.userAgent?.slice(0, 500) ?? null,
    ipAddress: meta?.ipAddress?.slice(0, 60) ?? null,
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function destroyAllUserSessions(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

export async function requestMeta(): Promise<SessionMeta> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  return {
    userAgent: headerList.get("user-agent"),
    ipAddress: forwarded?.split(",")[0]?.trim() ?? headerList.get("x-real-ip") ?? null,
  };
}

export async function getClientIp(): Promise<string> {
  const meta = await requestMeta();
  return meta.ipAddress ?? "unknown";
}

/**
 * Resolves the current user from the opaque session cookie.
 * Roles and permissions always come from the database, never from the browser.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const db = await getDb();
  const tokenHash = hashToken(token);
  const sessionRows = await db
    .select({ userId: sessions.userId, expiresAt: sessions.expiresAt })
    .from(sessions)
    .where(eq(sessions.tokenHash, tokenHash))
    .limit(1);
  const session = sessionRows[0];
  if (!session || session.expiresAt <= new Date()) return null;

  const userRows = await db.select().from(users).where(eq(users.id, session.userId)).limit(1);
  const user = userRows[0];
  if (!user || user.status !== "active") return null;

  const roleRows = await db
    .select({ roleId: roles.id, name: roles.name })
    .from(userRoles)
    .innerJoin(roles, eq(roles.id, userRoles.roleId))
    .where(eq(userRoles.userId, user.id));

  const roleIds = roleRows.map((row) => row.roleId);
  let permissionKeys: string[] = [];
  if (roleIds.length > 0) {
    const permissionRows = await db
      .select({ roleId: rolePermissions.roleId, key: permissionsTable.key })
      .from(rolePermissions)
      .innerJoin(permissionsTable, eq(permissionsTable.id, rolePermissions.permissionId));
    const allowedRoleIds = new Set(roleIds);
    permissionKeys = [
      ...new Set(
        permissionRows
          .filter((row) => allowedRoleIds.has(row.roleId))
          .map((row) => row.key),
      ),
    ];
  }

  const roleNames = roleRows.map((row) => row.name as RoleName);
  if (roleNames.length === 0) roleNames.push("customer");

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    country: user.country,
    avatarUrl: user.avatarUrl,
    status: user.status,
    emailVerifiedAt: user.emailVerifiedAt,
    roles: roleNames,
    permissions: permissionKeys,
    primaryRole: primaryRoleFor(roleNames),
  };
});

/** For server actions and route handlers: throws AppError instead of redirecting. */
export async function assertUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return user;
}

export async function assertPermission(permission: string): Promise<AuthUser> {
  const user = await assertUser();
  if (!hasPermission(user.permissions, permission)) {
    throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
  }
  return user;
}

/** For pages and layouts: redirects unauthenticated or unauthorized visitors. */
export async function requireUser(nextPath?: string): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    const { redirect } = await import("next/navigation");
    return redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  return user;
}

export async function requirePermission(permission: string, loginPath?: string): Promise<AuthUser> {
  const user = await requireUser(loginPath);
  if (!hasPermission(user.permissions, permission)) {
    const { redirect } = await import("next/navigation");
    return redirect("/unauthorized");
  }
  return user;
}

export async function requireAdminAccess(): Promise<AuthUser> {
  return requirePermission("admin.access");
}

export async function isSessionValidForUser(userId: string): Promise<boolean> {
  const db = await getDb();
  const rows = await db
    .select({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return rows.length > 0;
}
