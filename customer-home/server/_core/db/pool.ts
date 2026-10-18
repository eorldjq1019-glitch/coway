import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import { DB_ERR_UNAVAILABLE, DbError } from './errors.js';
import { ENV } from '../env.js';

const { Pool } = pg;

export interface QueryResultLike<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface DbClientLike {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResultLike<T>>;
  release(err?: Error | boolean): void;
}

export interface DbPoolLike {
  connect(): Promise<DbClientLike>;
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<QueryResultLike<T>>;
  end?(): Promise<void>;
}

export interface TestPoolStats {
  connectCount: number;
  releaseCount: number;
  doubleReleaseCount: number;
  activeCount: number;
  lastReleaseError?: Error | boolean;
}

let testStats: TestPoolStats = {
  connectCount: 0,
  releaseCount: 0,
  doubleReleaseCount: 0,
  activeCount: 0,
};

export function getTestPoolStats(): TestPoolStats {
  return { ...testStats };
}

export function resetTestPoolStats(): void {
  testStats = {
    connectCount: 0,
    releaseCount: 0,
    doubleReleaseCount: 0,
    activeCount: 0,
    lastReleaseError: undefined,
  };
}

let activePool: DbPoolLike | null = null;
let testPool: DbPoolLike | null = null;

export function setPoolForTest(adapter: DbPoolLike | { query: (t: string, v?: unknown[]) => Promise<unknown>; close?: () => Promise<void> } | null): void {
  resetTestPoolStats();
  if (!adapter) {
    testPool = null;
    activePool = null;
    return;
  }

  if ('connect' in adapter && typeof adapter.connect === 'function') {
    testPool = adapter as DbPoolLike;
    activePool = testPool;
    return;
  }

  const queryable = adapter as { query: (t: string, v?: unknown[]) => Promise<unknown>; close?: () => Promise<void> };
  testPool = {
    connect: async () => {
      testStats.connectCount++;
      testStats.activeCount++;
      let released = false;
      return {
        query: async <T = Record<string, unknown>>(text: string, values?: unknown[]) => {
          if (released) {
            throw new Error('Cannot query on released client');
          }
          const res = (await queryable.query(text, values)) as QueryResultLike<T>;
          return {
            rows: res?.rows ?? [],
            rowCount: typeof res?.rowCount === 'number' ? res.rowCount : (res?.rows?.length ?? 0),
          };
        },
        release: (err?: Error | boolean) => {
          if (released) {
            testStats.doubleReleaseCount++;
            throw new Error('Double release detected on test client');
          }
          released = true;
          testStats.releaseCount++;
          testStats.activeCount--;
          testStats.lastReleaseError = err;
        },
      };
    },
    query: async <T = Record<string, unknown>>(text: string, values?: unknown[]) => {
      const res = (await queryable.query(text, values)) as QueryResultLike<T>;
      return {
        rows: res?.rows ?? [],
        rowCount: typeof res?.rowCount === 'number' ? res.rowCount : (res?.rows?.length ?? 0),
      };
    },
    end: async () => {
      if (typeof queryable.close === 'function') {
        await queryable.close();
      }
    },
  };
  activePool = testPool;
}

export function getPool(): DbPoolLike {
  if (testPool) {
    return testPool;
  }
  if (activePool) {
    return activePool;
  }

  const url = ENV.supabaseDbUrl;
  if (!url) {
    throw new DbError(DB_ERR_UNAVAILABLE, 'UNAVAILABLE: SUPABASE_DB_URL is not set');
  }

  const parsedMax = ENV.fsdbPoolMax ? parseInt(ENV.fsdbPoolMax, 10) : 1;
  const max = Number.isNaN(parsedMax) || parsedMax < 1 ? 1 : parsedMax;
  const ca = ENV.supabaseDbCa;

  const ssl = ca
    ? { ca, rejectUnauthorized: true }
    : ENV.isProduction
      ? { rejectUnauthorized: true }
      : undefined;

  const pool = new Pool({
    connectionString: url,
    max,
    idleTimeoutMillis: 5000,
    keepAlive: true,
    ssl,
  });

  if (ENV.isVercel) {
    try {
      attachDatabasePool(pool);
    } catch {
      // ignore in non-vercel runtime
    }
  }

  activePool = pool as unknown as DbPoolLike;
  return activePool;
}

export async function closePool(): Promise<void> {
  const p = activePool;
  activePool = null;
  testPool = null;
  if (p?.end) {
    await p.end();
  }
}
