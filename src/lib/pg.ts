import { Pool } from "pg";

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
};

function normalizeConnectionString(raw: string): string {
  const trimmed = raw.trim().replace(/^["']|["']$/g, "");
  // Supabase Session Pooler (port 5432) caps total clients (~15) and easily
  // hits EMAXCONNSESSION on serverless (Vercel). Switch to Transaction Pooler
  // (port 6543) automatically when using *.pooler.supabase.com.
  return trimmed.replace(
    /(\.pooler\.supabase\.com):5432(\/|\?|$)/,
    "$1:6543$2"
  );
}

export function getPool(): Pool {
  if (globalForPg.pgPool) {
    return globalForPg.pgPool;
  }

  const rawConnectionString = process.env.DATABASE_URL;
  if (!rawConnectionString) {
    throw new Error(
      "DATABASE_URL belum diatur. Isi DATABASE_URL di .env.local dengan connection string Supabase Anda."
    );
  }

  const connectionString = normalizeConnectionString(rawConnectionString);

  const pool = new Pool({
    connectionString,
    ssl: {
      rejectUnauthorized: false,
    },
    max: 3,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
  });

  globalForPg.pgPool = pool;

  return pool;
}
