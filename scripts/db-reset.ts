import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { loadEnvFiles } from "./load-env";

loadEnvFiles();

if (process.env.DATABASE_URL) {
  console.error(
    "db:reset only resets the local embedded database. It refuses to delete data in DATABASE_URL.",
  );
  process.exit(1);
}

const dataDir = process.env.PGLITE_DATA_DIR ?? ".data/pglite";
const target = resolve(process.cwd(), dataDir);
if (!target.startsWith(resolve(process.cwd(), ".data"))) {
  console.error("Refusing to remove a PGLITE_DATA_DIR outside .data/.");
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
console.log("Local database removed. Running migrations and seed...");

for (const script of ["scripts/db-migrate.ts", "scripts/db-seed.ts"]) {
  const result = spawnSync("npx", ["tsx", script], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
