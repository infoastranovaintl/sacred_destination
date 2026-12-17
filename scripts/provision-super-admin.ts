import { eq } from "drizzle-orm";
import { loadEnvFiles } from "./load-env";
import { getDb } from "../src/db";
import {
  permissions as permissionsTable,
  rolePermissions,
  roles as rolesTable,
  userProfiles,
  userRoles,
  users,
} from "../src/db/schema";
import { hashPassword, passwordStrengthError } from "../src/lib/auth/password";
import {
  PERMISSION_DEFINITIONS,
  ROLE_DEFINITIONS,
  ROLE_PERMISSION_MAP,
  ROLES,
  type RoleName,
} from "../src/lib/permissions";
import { writeAuditLog } from "../src/server/services/audit-service";

loadEnvFiles();

function requiredValue(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required.`);
  return value;
}

async function main() {
  const email = requiredValue("SUPER_ADMIN_EMAIL").toLowerCase();
  const password = process.env.SUPER_ADMIN_PASSWORD ?? "";
  const fullName = process.env.SUPER_ADMIN_NAME?.trim() || "Super Admin";

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error("SUPER_ADMIN_EMAIL must be a valid email address.");
  }
  if (password.length < 12) {
    throw new Error("SUPER_ADMIN_PASSWORD must be at least 12 characters.");
  }
  const weakPassword = passwordStrengthError(password);
  if (weakPassword) {
    throw new Error(`SUPER_ADMIN_PASSWORD is too weak. ${weakPassword}`);
  }

  const db = await getDb();

  // Make sure the base roles and permissions exist in a fresh database.
  await db
    .insert(permissionsTable)
    .values(PERMISSION_DEFINITIONS.map((item) => ({ key: item.key, description: item.description })))
    .onConflictDoNothing();
  await db
    .insert(rolesTable)
    .values(
      ROLE_DEFINITIONS.map((role) => ({
        name: role.name,
        label: role.label,
        description: role.description,
      })),
    )
    .onConflictDoNothing();

  const permissionRows = await db
    .select({ id: permissionsTable.id, key: permissionsTable.key })
    .from(permissionsTable);
  const roleRows = await db.select({ id: rolesTable.id, name: rolesTable.name }).from(rolesTable);
  const permissionIdByKey = new Map(permissionRows.map((row) => [row.key, row.id]));
  const roleIdByName = new Map(roleRows.map((row) => [row.name, row.id]));

  const nextRolePermissions: Array<{ roleId: string; permissionId: string }> = [];
  for (const role of ROLE_DEFINITIONS) {
    const roleId = roleIdByName.get(role.name);
    if (!roleId) continue;
    for (const key of ROLE_PERMISSION_MAP[role.name as RoleName]) {
      const permissionId = permissionIdByKey.get(key);
      if (permissionId) nextRolePermissions.push({ roleId, permissionId });
    }
  }
  if (nextRolePermissions.length) {
    await db.insert(rolePermissions).values(nextRolePermissions).onConflictDoNothing();
  }

  const superAdminRoleId = roleIdByName.get(ROLES.SUPER_ADMIN);
  if (!superAdminRoleId) throw new Error("Could not create the Super Admin role.");

  const passwordHash = await hashPassword(password);
  const now = new Date();
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);

  let userId: string;
  if (existing.length) {
    userId = existing[0].id;
    await db
      .update(users)
      .set({
        passwordHash,
        fullName,
        status: "active",
        emailVerifiedAt: now,
        failedLoginAttempts: 0,
        lockedUntil: null,
        updatedAt: now,
      })
      .where(eq(users.id, userId));
    console.log(`Updated existing account: ${email}`);
  } else {
    const inserted = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName,
        status: "active",
        emailVerifiedAt: now,
      })
      .returning({ id: users.id });
    userId = inserted[0].id;
    await db.insert(userProfiles).values({ userId }).onConflictDoNothing();
    console.log(`Created account: ${email}`);
  }

  await db.insert(userRoles).values({ userId, roleId: superAdminRoleId }).onConflictDoNothing();

  await writeAuditLog({
    action: "auth.provisioned_super_admin",
    entityType: "user",
    entityId: userId,
    description: `Super admin access prepared for ${email}.`,
  });

  console.log("Super admin account is ready.");
  process.exit(0);
}

main().catch((error) => {
  console.error("Super admin provisioning failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
