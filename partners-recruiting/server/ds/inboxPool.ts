import pg from "pg";

const { Pool } = pg;

export interface PgClientLike {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: T[]; rowCount?: number | null }>;
  release(err?: Error | boolean): void;
}

export interface PgPoolLike {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<{ rows: T[]; rowCount?: number | null }>;
  connect?(): Promise<PgClientLike>;
  end?(): Promise<void>;
}

let activePool: PgPoolLike | null = null;
let testPool: PgPoolLike | null = null;

export function setInboxPoolForTest(pool: PgPoolLike | null): void {
  testPool = pool;
  activePool = pool;
}

export function getInboxPool(): PgPoolLike | null {
  if (testPool) return testPool;
  if (activePool) return activePool;

  const url = process.env.SUPABASE_DB_URL;
  if (!url || url.trim() === "") {
    console.warn("[CONFIG WARN] SUPABASE_DB_URL is not set; PG inbox path inactive");
    return null;
  }

  const pool = new Pool({
    connectionString: url.trim(),
    max: 2,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 5000,
    keepAlive: true,
  });

  activePool = pool as unknown as PgPoolLike;
  return activePool;
}

export async function closeInboxPool(): Promise<void> {
  const p = activePool;
  activePool = null;
  testPool = null;
  if (p?.end) {
    await p.end();
  }
}
