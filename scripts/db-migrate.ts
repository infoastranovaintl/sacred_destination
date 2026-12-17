import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnvFiles } from "./load-env";

loadEnvFiles();

async function main() {
  const migrationsFolder = resolve(process.cwd(), "drizzle");
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const [{ neonConfig, Pool }, wsModule, { drizzle }, { migrate }] = await Promise.all([
      import("@neondatabase/serverless"),
      import("ws"),
      import("drizzle-orm/neon-serverless"),
      import("drizzle-orm/neon-serverless/migrator"),
    ]);
    neonConfig.webSocketConstructor = wsModule.default;
    const pool = new Pool({ connectionString: databaseUrl });
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder });
    await pool.end();
    console.log("Migrations applied to Neon PostgreSQL.");
    return;
  }

  const dataDir = process.env.PGLITE_DATA_DIR ?? ".data/pglite";
  mkdirSync(resolve(process.cwd(), ".data"), { recursive: true });
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  const client = new PGlite(dataDir);
  try {
    const db = drizzle(client);
    await migrate(db, { migrationsFolder });
    console.log(`Migrations applied to local PostgreSQL runtime (${dataDir}).`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error);
  process.exit(1);
});
