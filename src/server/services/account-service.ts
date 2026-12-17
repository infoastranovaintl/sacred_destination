import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { emailVerificationTokens, passwordResetTokens, sessions, users } from "@/db/schema";
import { getAppUrl, getEnv } from "@/config/env";
import { hashPassword, hashToken, verifyPassword, generateToken } from "@/lib/auth/password";
import { AppError } from "@/lib/errors";
import { writeAuditLog } from "./audit-service";
import { sendEmail } from "./notification-service";

const HOUR = 60 * 60 * 1000;

export async function createEmailVerification(userId: string, email: string, fullName: string): Promise<{ verifyUrl: string; emailStatus: string }> {
  const db = await getDb();
  const token = generateToken();
  await db.insert(emailVerificationTokens).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 24 * HOUR),
  });
  const verifyUrl = `${getAppUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const result = await sendEmail({
    to: email,
    template: "verify_email",
    userId,
    data: { name: fullName, url: verifyUrl },
  });
  return { verifyUrl, emailStatus: result.status };
}

export async function verifyEmailToken(rawToken: string): Promise<{ ok: boolean; message: string }> {
  if (!rawToken || rawToken.length < 20) return { ok: false, message: "This verification link is invalid." };
  const db = await getDb();
  const hash = hashToken(rawToken);
  const rows = await db
    .select({ token: emailVerificationTokens, user: users })
    .from(emailVerificationTokens)
    .innerJoin(users, eq(users.id, emailVerificationTokens.userId))
    .where(and(eq(emailVerificationTokens.tokenHash, hash), isNull(emailVerificationTokens.usedAt), gt(emailVerificationTokens.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row) return { ok: false, message: "This verification link is invalid or has expired. Request a new one from your dashboard." };

  await db.transaction(async (tx) => {
    await tx.update(emailVerificationTokens).set({ usedAt: new Date() }).where(eq(emailVerificationTokens.id, row.token.id));
    await tx.update(users).set({ emailVerifiedAt: new Date(), updatedAt: new Date() }).where(eq(users.id, row.user.id));
  });
  await writeAuditLog({
    actor: { id: row.user.id, email: row.user.email },
    action: "auth.email_verified",
    entityType: "user",
    entityId: row.user.id,
    description: `Email verified for ${row.user.email}.`,
  });
  return { ok: true, message: "Your email address is verified. You can continue to your dashboard." };
}

export async function requestPasswordReset(email: string): Promise<{ resetUrl?: string; emailStatus: string }> {
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  const user = rows[0];
  if (!user || user.status !== "active") {
    return { emailStatus: "skipped" };
  }
  const token = generateToken();
  await db.insert(passwordResetTokens).values({
    userId: user.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + HOUR),
  });
  const resetUrl = `${getAppUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const result = await sendEmail({
    to: user.email,
    template: "reset_password",
    userId: user.id,
    data: { name: user.fullName, url: resetUrl },
  });
  await writeAuditLog({
    actor: { id: user.id, email: user.email },
    action: "auth.password_reset_requested",
    entityType: "user",
    entityId: user.id,
    description: `Password reset requested for ${user.email}.`,
  });
  const env = getEnv();
  const exposeDevLink = env.NODE_ENV !== "production" && !env.RESEND_API_KEY;
  return { resetUrl: exposeDevLink ? resetUrl : undefined, emailStatus: result.status };
}

export async function resetPasswordWithToken(rawToken: string, newPassword: string): Promise<void> {
  const db = await getDb();
  const hash = hashToken(rawToken);
  const rows = await db
    .select({ token: passwordResetTokens, user: users })
    .from(passwordResetTokens)
    .innerJoin(users, eq(users.id, passwordResetTokens.userId))
    .where(and(eq(passwordResetTokens.tokenHash, hash), isNull(passwordResetTokens.usedAt), gt(passwordResetTokens.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row) throw new AppError("VALIDATION", "This reset link is invalid or has expired. Request a new one.");
  if (row.user.status !== "active") throw new AppError("FORBIDDEN", "This account is not active. Contact support.");

  const passwordHash = await hashPassword(newPassword);
  await db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ passwordHash, failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
      .where(eq(users.id, row.user.id));
    await tx.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, row.token.id));
    await tx.delete(sessions).where(eq(sessions.userId, row.user.id));
  });
  await writeAuditLog({
    actor: { id: row.user.id, email: row.user.email },
    action: "auth.password_reset_completed",
    entityType: "user",
    entityId: row.user.id,
    description: `Password reset completed for ${row.user.email}. All sessions signed out.`,
  });
}

export async function changeUserPassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = rows[0];
  if (!user) throw new AppError("NOT_FOUND", "Account not found.");
  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) throw new AppError("VALIDATION", "Your current password is incorrect.", { field: "currentPassword" });
  if (await verifyPassword(newPassword, user.passwordHash)) {
    throw new AppError("VALIDATION", "Choose a password you have not used before.", { field: "newPassword" });
  }
  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, userId));
  await writeAuditLog({
    actor: { id: user.id, email: user.email },
    action: "auth.password_changed",
    entityType: "user",
    entityId: user.id,
    description: `Password changed for ${user.email}.`,
  });
}
