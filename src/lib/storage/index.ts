import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { getEnv } from "@/config/env";
import { AppError } from "@/lib/errors";

export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

const IMAGE_SIGNATURES: Array<{ mime: string; ext: string; test: (b: Buffer) => boolean }> = [
  { mime: "image/jpeg", ext: ".jpg", test: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    ext: ".png",
    test: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    mime: "image/webp",
    ext: ".webp",
    test: (b) => b.length > 12 && b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
  },
  { mime: "image/gif", ext: ".gif", test: (b) => b.length > 6 && ["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString("ascii")) },
  {
    mime: "image/avif",
    ext: ".avif",
    test: (b) => b.length > 12 && b.subarray(4, 8).toString("ascii") === "ftyp" && b.subarray(8, 12).toString("ascii").includes("avif"),
  },
];

const DOCUMENT_SIGNATURES: Array<{ mime: string; ext: string; test: (b: Buffer) => boolean }> = [
  { mime: "application/pdf", ext: ".pdf", test: (b) => b.length > 4 && b.subarray(0, 4).toString("ascii") === "%PDF" },
  ...IMAGE_SIGNATURES,
];

export type UploadKind = "image" | "document";

export type StoredFile = {
  url: string;
  pathname: string;
  mimeType: string;
  size: number;
  provider: "vercel-blob" | "local";
};

export function isManagedLocalUrl(url: string): boolean {
  return url.startsWith("/uploads/");
}

export function isVercelBlobUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}

/** Validates a file against its actual magic bytes, not only the browser-provided type. */
export async function inspectFile(
  file: File,
  kind: UploadKind,
): Promise<{ buffer: Buffer; mime: string; ext: string }> {
  const maxBytes = kind === "image" ? MAX_IMAGE_BYTES : MAX_DOCUMENT_BYTES;
  if (!file || file.size === 0) throw new AppError("VALIDATION", "Choose a file to upload.");
  if (file.size > maxBytes) {
    throw new AppError("VALIDATION", `File is too large. Maximum size is ${Math.round(maxBytes / 1024 / 1024)} MB.`);
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const signatures = kind === "image" ? IMAGE_SIGNATURES : DOCUMENT_SIGNATURES;
  const match = signatures.find((signature) => signature.test(buffer));
  if (!match) {
    throw new AppError(
      "VALIDATION",
      kind === "image"
        ? "Unsupported image. Upload a JPEG, PNG, WebP, GIF or AVIF file."
        : "Unsupported document. Upload a PDF or image file.",
    );
  }
  return { buffer, mime: match.mime, ext: match.ext };
}

/**
 * Uploads to Vercel Blob when BLOB_READ_WRITE_TOKEN is configured.
 * Local development falls back to public/uploads; production without Blob fails clearly.
 */
export async function uploadFile(file: File, folder: string, kind: UploadKind = "image"): Promise<StoredFile> {
  const { buffer, mime, ext } = await inspectFile(file, kind);
  const env = getEnv();
  const safeFolder = folder.replace(/[^a-z0-9-_]/gi, "").toLowerCase() || "general";
  const filename = `${randomUUID()}${ext}`;
  const pathname = `${safeFolder}/${filename}`;

  if (env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(pathname, buffer, {
      access: "public",
      token: env.BLOB_READ_WRITE_TOKEN,
      contentType: mime,
      addRandomSuffix: false,
    });
    return { url: blob.url, pathname: blob.pathname, mimeType: mime, size: buffer.length, provider: "vercel-blob" };
  }

  const allowLocal = env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_UPLOADS === "true";
  if (!allowLocal) {
    throw new AppError(
      "CONFIGURATION",
      "Media storage is not configured. Add BLOB_READ_WRITE_TOKEN to the environment.",
    );
  }

  const uploadRoot = resolve(process.cwd(), "public", "uploads", safeFolder);
  await mkdir(uploadRoot, { recursive: true });
  const filePath = join(uploadRoot, filename);
  await writeFile(filePath, buffer);
  return {
    url: `/uploads/${safeFolder}/${filename}`,
    pathname,
    mimeType: mime,
    size: buffer.length,
    provider: "local",
  };
}

export async function deleteStoredFile(url: string): Promise<void> {
  const env = getEnv();
  if (isVercelBlobUrl(url)) {
    if (!env.BLOB_READ_WRITE_TOKEN) {
      throw new AppError("CONFIGURATION", "Cannot delete Blob media without BLOB_READ_WRITE_TOKEN.");
    }
    const { del } = await import("@vercel/blob");
    await del(url, { token: env.BLOB_READ_WRITE_TOKEN });
    return;
  }
  if (isManagedLocalUrl(url)) {
    const rel = url.replace(/^\/uploads\//, "");
    if (rel.includes("..")) throw new AppError("VALIDATION", "Invalid file path.");
    const uploadsRoot = resolve(process.cwd(), "public", "uploads");
    const filePath = resolve(uploadsRoot, rel);
    if (!filePath.startsWith(uploadsRoot)) throw new AppError("VALIDATION", "Invalid file path.");
    try {
      await unlink(filePath);
    } catch {
      // Missing local file: nothing to remove.
    }
    return;
  }
  throw new AppError("VALIDATION", "Seeded or external images cannot be deleted from this library.");
}
