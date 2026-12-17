import { existsSync } from "node:fs";
import { resolve } from "node:path";

/** Loads .env.local then .env for standalone tsx scripts (Next.js does this itself). */
export function loadEnvFiles(): void {
  for (const file of [".env.local", ".env"]) {
    const full = resolve(process.cwd(), file);
    if (existsSync(full)) {
      try {
        process.loadEnvFile(full);
      } catch {
        // Older Node versions or malformed lines are handled by the caller's validation.
      }
    }
  }
}
