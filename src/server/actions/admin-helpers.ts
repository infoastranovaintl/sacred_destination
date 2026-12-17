import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";

export function withQuery(path: string, key: string, value: string): string {
  const [base, existing] = path.split("?");
  const params = new URLSearchParams(existing ?? "");
  params.set(key, value);
  const query = params.toString();
  return query ? `${base}?${query}` : base;
}

export type ActionOutcome = string | { message?: string; path?: string } | void;

/**
 * Runs an admin form action and redirects back with a success message or a safe error message.
 * Keeps redirect() outside the try/catch so Next.js navigation errors are never swallowed.
 */
export async function completeAction(fallbackPath: string, run: () => Promise<ActionOutcome>): Promise<never> {
  let message = "Changes saved.";
  let targetPath = fallbackPath;
  let error: string | undefined;
  try {
    const outcome = await run();
    if (typeof outcome === "string") {
      message = outcome;
    } else if (outcome && typeof outcome === "object") {
      if (outcome.message) message = outcome.message;
      if (outcome.path) targetPath = outcome.path;
    }
  } catch (caught) {
    if (caught instanceof AppError) {
      error = caught.message;
    } else {
      console.error("[admin action]", caught);
      error = "Something went wrong. Please try again.";
    }
  }
  redirect(error ? withQuery(targetPath, "error", error) : withQuery(targetPath, "message", message));
}

export function formText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export function formCheckbox(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function formInt(formData: FormData, key: string, fallback = 0): number {
  const raw = formText(formData, key);
  const value = Number.parseInt(raw, 10);
  return Number.isFinite(value) ? value : fallback;
}

export function formNullable(formData: FormData, key: string): string | null {
  const value = formText(formData, key);
  return value === "" ? null : value;
}

export function formList(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim())
    .filter(Boolean);
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function normalizeSlug(input: string, fallbackSource: string): string {
  const base = (input.trim() || fallbackSource)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 170);
  if (base.length < 2) throw new AppError("VALIDATION", "Enter a valid slug (letters, numbers and hyphens).");
  return base;
}

export function requireText(value: string, label: string, min = 2, max = 4000): string {
  if (value.length < min) throw new AppError("VALIDATION", `${label} is required.`);
  if (value.length > max) throw new AppError("VALIDATION", `${label} is too long.`);
  return value;
}

export function isUniqueViolation(error: unknown): boolean {
  const candidate = error as { code?: string; message?: string; cause?: { code?: string; message?: string } } | null;
  const code = candidate?.code ?? candidate?.cause?.code;
  const message = candidate?.message ?? candidate?.cause?.message ?? "";
  return code === "23505" || message.includes("duplicate key");
}
