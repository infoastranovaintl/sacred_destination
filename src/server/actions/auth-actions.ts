"use server";

import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { media, roles, userProfiles, userRoles, users } from "@/db/schema";
import { getEnv } from "@/config/env";
import { hashPassword, hashToken, generateToken, verifyPassword } from "@/lib/auth/password";
import {
  assertUser,
  createSession,
  destroyAllUserSessions,
  destroyCurrentSession,
  getClientIp,
  requestMeta,
  getCurrentUser,
} from "@/lib/auth/session";
import { AppError, toActionError, type ActionResult } from "@/lib/errors";
import { homeForRoles } from "@/lib/permissions";
import { checkRateLimit, enforceRateLimit } from "@/lib/security/rate-limit";
import { uploadFile } from "@/lib/storage";
import {
  changePasswordSchema,
  flattenZodErrors,
  forgotPasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/lib/validation/schemas";
import { writeAuditLog } from "@/server/services/audit-service";
import {
  changeUserPassword,
  createEmailVerification,
  requestPasswordReset,
  resetPasswordWithToken,
} from "@/server/services/account-service";
import { sendEmail } from "@/server/services/notification-service";

function safeNext(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/login") || next.startsWith("/register")) return null;
  return next;
}

export async function loginAction(input: { email: string; password: string; next?: string }): Promise<ActionResult> {
  try {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const { email, password } = parsed.data;
    const ip = await getClientIp();
    await enforceRateLimit("login", `${ip}:${email}`, 12, 15 * 60, "Too many sign-in attempts. Please wait a few minutes and try again.");

    const db = await getDb();
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = rows[0];

    if (user?.lockedUntil && user.lockedUntil > new Date()) {
      return { ok: false, error: "Too many failed attempts. Please try again in a few minutes." };
    }

    const genericError = "Email or password is incorrect.";
    if (!user) {
      await writeAuditLog({ action: "auth.login_failed", entityType: "auth", description: `Failed sign-in attempt for ${email}.`, metadata: { email }, ipAddress: ip });
      return { ok: false, error: genericError };
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      const attempts = user.failedLoginAttempts + 1;
      const shouldLock = attempts >= 5;
      await db
        .update(users)
        .set({
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : user.lockedUntil,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
      await writeAuditLog({ actor: { id: user.id, email: user.email }, action: "auth.login_failed", entityType: "auth", description: `Failed sign-in attempt for ${user.email}.`, ipAddress: ip });
      return { ok: false, error: genericError };
    }

    if (user.status !== "active") {
      return { ok: false, error: user.status === "disabled" ? "This account has been disabled. Please contact support." : "This account is not active yet. Please contact support." };
    }

    await db.update(users).set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(users.id, user.id));
    await createSession(user.id, await requestMeta());

    const roleRows = await db
      .select({ roleId: roles.id, name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(eq(userRoles.userId, user.id));
    const roleNames = roleRows.map((row) => row.name);
    const target = safeNext(input.next) ?? homeForRoles(roleNames);

    await writeAuditLog({ actor: { id: user.id, email: user.email }, action: "auth.login", entityType: "auth", description: `${user.email} signed in.`, ipAddress: ip });
    redirect(target);
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
    return toActionError(error);
  }
}

export async function registerAction(input: {
  fullName: string;
  email: string;
  phone?: string;
  country?: string;
  password: string;
  confirmPassword: string;
}): Promise<ActionResult<{ verifyUrl?: string; emailStatus?: string }>> {
  try {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const ip = await getClientIp();
    await enforceRateLimit("register", ip, 6, 10 * 60, "Too many accounts created from this connection. Please try again later.");
    const db = await getDb();
    const data = parsed.data;

    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, data.email)).limit(1);
    if (existing[0]) {
      return { ok: false, error: "An account with this email already exists. Sign in instead.", field: "email" };
    }
    const roleRows = await db.select().from(roles).where(eq(roles.name, "customer")).limit(1);
    const customerRole = roleRows[0];
    if (!customerRole) throw new AppError("CONFIGURATION", "Customer role is missing. Run database migrations and seed.");

    const passwordHash = await hashPassword(data.password);
    const now = new Date();
    const created = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          email: data.email,
          passwordHash,
          fullName: data.fullName,
          phone: data.phone || null,
          country: data.country || null,
          status: "active",
          emailVerifiedAt: null,
          lastLoginAt: now,
        })
        .returning();
      await tx.insert(userProfiles).values({ userId: inserted[0].id });
      await tx.insert(userRoles).values({ userId: inserted[0].id, roleId: customerRole.id });
      return inserted[0];
    });

    await createSession(created.id, await requestMeta());
    const verification = await createEmailVerification(created.id, created.email, created.fullName);
    await sendEmail({ to: created.email, template: "welcome", userId: created.id, data: { name: created.fullName } });
    await writeAuditLog({ actor: { id: created.id, email: created.email }, action: "auth.registered", entityType: "user", entityId: created.id, description: `New customer account created for ${created.email}.`, ipAddress: ip });

    const env = getEnv();
    if (verification.emailStatus === "skipped" && env.NODE_ENV !== "production" && !env.RESEND_API_KEY) {
      return {
        ok: true,
        data: { verifyUrl: verification.verifyUrl, emailStatus: verification.emailStatus },
        message: "Account created. Email delivery is not configured, so use the development link below to verify your email.",
      };
    }
    redirect("/dashboard?welcome=1");
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
    return toActionError(error);
  }
}

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/");
}

export async function resendVerificationAction(): Promise<ActionResult<{ verifyUrl?: string }>> {
  try {
    const user = await assertUser();
    if (user.emailVerifiedAt) return { ok: true, message: "Your email address is already verified." };
    await enforceRateLimit("resend_verification", user.id, 4, 10 * 60, "Please wait a few minutes before requesting another email.");
    const db = await getDb();
    const full = await db.select({ fullName: users.fullName, email: users.email }).from(users).where(eq(users.id, user.id)).limit(1);
    if (!full[0]) throw new AppError("NOT_FOUND", "Account not found.");
    const verification = await createEmailVerification(user.id, full[0].email, full[0].fullName);
    const env = getEnv();
    if (verification.emailStatus === "sent") {
      return { ok: true, message: "Verification email sent. Check your inbox." };
    }
    if (env.NODE_ENV !== "production" && !env.RESEND_API_KEY) {
      return { ok: true, data: { verifyUrl: verification.verifyUrl }, message: "Email delivery is not configured. Use the development verification link below." };
    }
    return { ok: false, error: "Email delivery is not configured or the email could not be sent. Please contact support." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function forgotPasswordAction(input: { email: string }): Promise<ActionResult<{ resetUrl?: string }>> {
  try {
    const parsed = forgotPasswordSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: flattenZodErrors(parsed.error).message, field: "email" };
    }
    const ip = await getClientIp();
    const limit = await checkRateLimit("forgot_password", `${ip}:${parsed.data.email}`, 5, 15 * 60);
    if (!limit.allowed) {
      return { ok: false, error: "Too many reset requests. Please wait a few minutes and try again." };
    }
    const result = await requestPasswordReset(parsed.data.email);
    return {
      ok: true,
      data: { resetUrl: result.resetUrl },
      message: "If an active account exists for that email, password reset instructions have been prepared. Check your inbox.",
    };
  } catch (error) {
    return toActionError(error);
  }
}

export async function resetPasswordAction(input: { token: string; password: string; confirmPassword: string }): Promise<ActionResult> {
  try {
    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    await resetPasswordWithToken(parsed.data.token, parsed.data.password);
    redirect("/login?reset=1");
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error && String((error as { digest?: string }).digest).startsWith("NEXT_REDIRECT")) throw error;
    return toActionError(error);
  }
}

export async function changePasswordAction(input: { currentPassword: string; newPassword: string; confirmPassword: string }): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    await enforceRateLimit("change_password", user.id, 6, 15 * 60);
    await changeUserPassword(user.id, parsed.data.currentPassword, parsed.data.newPassword);
    await createSession(user.id, await requestMeta());
    revalidatePath("/dashboard/profile");
    return { ok: true, message: "Password updated. Other sessions were signed out for security." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateProfileAction(input: {
  fullName: string;
  phone?: string;
  country?: string;
  bio?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
}): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) {
      const issue = flattenZodErrors(parsed.error);
      return { ok: false, error: issue.message, field: issue.field };
    }
    const data = parsed.data;
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          fullName: data.fullName,
          phone: data.phone || null,
          country: data.country || null,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));
      await tx
        .insert(userProfiles)
        .values({
          userId: user.id,
          bio: data.bio || null,
          emergencyContactName: data.emergencyContactName || null,
          emergencyContactPhone: data.emergencyContactPhone || null,
        })
        .onConflictDoUpdate({
          target: userProfiles.userId,
          set: {
            bio: data.bio || null,
            emergencyContactName: data.emergencyContactName || null,
            emergencyContactPhone: data.emergencyContactPhone || null,
            updatedAt: new Date(),
          },
        });
    });
    await writeAuditLog({ actor: user, action: "profile.updated", entityType: "user", entityId: user.id, description: `${user.email} updated their profile.` });
    revalidatePath("/dashboard/profile");
    revalidatePath("/dashboard");
    return { ok: true, message: "Profile updated." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateAvatarAction(formData: FormData): Promise<ActionResult> {
  try {
    const user = await assertUser();
    const file = formData.get("avatar");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false, error: "Choose an image to upload.", field: "avatar" };
    }
    await enforceRateLimit("avatar_upload", user.id, 10, 10 * 60);
    const stored = await uploadFile(file, "avatars", "image");
    const db = await getDb();
    const inserted = await db
      .insert(media)
      .values({
        url: stored.url,
        pathname: stored.pathname,
        altText: `Profile photo of ${user.fullName}`,
        title: `${user.fullName} avatar`,
        mimeType: stored.mimeType,
        size: stored.size,
        folder: "avatars",
        uploadedBy: user.id,
      })
      .returning();
    await db.update(users).set({ avatarUrl: inserted[0].url, updatedAt: new Date() }).where(eq(users.id, user.id));
    await writeAuditLog({ actor: user, action: "profile.avatar_updated", entityType: "user", entityId: user.id, description: `${user.email} updated their profile photo.` });
    revalidatePath("/dashboard/profile");
    revalidatePath("/dashboard");
    return { ok: true, message: "Profile photo updated." };
  } catch (error) {
    return toActionError(error);
  }
}

/** Used by client components that need the fresh user after profile updates. */
export async function refreshCurrentUser() {
  return getCurrentUser();
}

// Keep sql import available for rate-limit-adjacent queries without bundler warnings.
void sql;
void hashToken;
void generateToken;
void destroyAllUserSessions;
