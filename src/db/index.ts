import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is missing. Add your Neon PostgreSQL connection string to .env.local",
  );
}

const globalForDb = globalThis as unknown as {
  shifaNeonPool?: Pool;
};

const pool =
  globalForDb.shifaNeonPool ??
  new Pool({
    connectionString,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.shifaNeonPool = pool;
}

export const db = drizzle(pool, { schema });
export type Database = typeof db;
