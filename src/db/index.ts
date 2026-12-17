import type { NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

export type Database = NeonDatabase<typeof schema>;

type DbGlobal = typeof globalThis & {
  __sacredDb?: Database;
  __sacredDbPromise?: Promise<Database>;
};

const globalForDb = globalThis as DbGlobal;

async function createDatabase(): Promise<Database> {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    // Production path: Neon serverless PostgreSQL over WebSockets.
    const [{ neonConfig, Pool }, wsModule, { drizzle }] = await Promise.all([
      import("@neondatabase/serverless"),
      import("ws"),
      import("drizzle-orm/neon-serverless"),
    ]);
    neonConfig.webSocketConstructor = wsModule.default;
    const pool = new Pool({ connectionString: databaseUrl });
    return drizzle(pool, { schema }) as unknown as Database;
  }

  // Development / test fallback: embedded PostgreSQL (PGlite) persisted on disk.
  const [{ PGlite }, { drizzle }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
  ]);
  const dataDir = process.env.PGLITE_DATA_DIR ?? ".data/pglite";
  const client = new PGlite(dataDir);
  await client.waitReady;
  return drizzle(client, { schema }) as unknown as Database;
}

/** Returns a cached database client. Await it in every server function. */
export async function getDb(): Promise<Database> {
  if (globalForDb.__sacredDb) return globalForDb.__sacredDb;
  if (!globalForDb.__sacredDbPromise) {
    globalForDb.__sacredDbPromise = createDatabase().then((db) => {
      globalForDb.__sacredDb = db;
      return db;
    });
  }
  return globalForDb.__sacredDbPromise;
}

export function isLocalDatabase(): boolean {
  return !process.env.DATABASE_URL;
}

export { schema };
