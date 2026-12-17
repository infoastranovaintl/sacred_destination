import { randomBytes, randomUUID } from "node:crypto";

/** Server-only ID and reference generators. Do not import from client components. */

export function generateOpaqueToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("base64url");
}

export function generateReference(prefix = "SD"): string {
  const date = new Date();
  const stamp = `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}`;
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return `${prefix}-${stamp}-${suffix}`;
}

export function generateTicketNumber(): string {
  const stamp = new Date().toISOString().slice(2, 10).replace(/-/g, "");
  return `SUP-${stamp}-${randomBytes(2).toString("hex").toUpperCase()}`;
}

export function newId(): string {
  return randomUUID();
}
