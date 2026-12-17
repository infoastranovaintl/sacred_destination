import { and, eq, lt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { AppError } from "@/lib/errors";

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Database-backed fixed-window rate limiter. Works across serverless instances.
 * The increment is atomic via ON CONFLICT so concurrent requests cannot bypass it.
 */
export async function checkRateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
): Promise<RateLimitResult> {
  const db = await getDb();
  const now = new Date();
  const windowStart = new Date(Math.floor(now.getTime() / (windowSeconds * 1000)) * windowSeconds * 1000);
  const retryAfterSeconds = Math.max(1, Math.ceil((windowStart.getTime() + windowSeconds * 1000 - now.getTime()) / 1000));

  // Clear stale rows for this key only when the window changed.
  await db
    .delete(rateLimits)
    .where(
      and(
        eq(rateLimits.scope, scope),
        eq(rateLimits.identifier, identifier),
        lt(rateLimits.windowStart, windowStart),
      ),
    );

  const rows = await db
    .insert(rateLimits)
    .values({
      scope,
      identifier,
      windowStart,
      hits: 1,
    })
    .onConflictDoUpdate({
      target: [rateLimits.scope, rateLimits.identifier],
      set: {
        hits: sql`CASE WHEN ${rateLimits.windowStart} = ${windowStart} THEN ${rateLimits.hits} + 1 ELSE 1 END`,
        windowStart: sql`CASE WHEN ${rateLimits.windowStart} = ${windowStart} THEN ${rateLimits.windowStart} ELSE ${windowStart} END`,
        updatedAt: now,
      },
    })
    .returning({ hits: rateLimits.hits });

  const hits = rows[0]?.hits ?? 1;
  return {
    allowed: hits <= limit,
    remaining: Math.max(0, limit - hits),
    retryAfterSeconds,
  };
}

export async function enforceRateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
  message = "Too many attempts. Please wait a moment and try again.",
): Promise<void> {
  const result = await checkRateLimit(scope, identifier, limit, windowSeconds);
  if (!result.allowed) {
    throw new AppError("RATE_LIMITED", message, { status: 429 });
  }
}

/** For route handlers: validates that a mutating request came from our own origin. */
export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // Non-browser clients (curl/tests) still need auth; cookies are SameSite=Lax.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
