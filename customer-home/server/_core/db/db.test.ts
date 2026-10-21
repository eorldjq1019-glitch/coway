import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import {
  setPoolForTest,
  closePool,
  getPool,
  getTestPoolStats,
  resetTestPoolStats,
  withTx,
  withRead,
  getCurrentTx,
  onTxHttp,
  runWithDeadline,
  checkDeadline,
  DbError,
  mapPgError,
  DB_ERR_DEADLINE_EXCEEDED,
  DB_ERR_ALREADY_EXISTS,
  DB_ERR_ABORTED,
  DB_ERR_UNAVAILABLE,
} from './index.js';
import { ENV } from '../env.js';

describe('db layer: withTx, epoch fencing, deadlines, error mapping, tripwire', () => {
  let pglite: PGlite;

  beforeEach(async () => {
    pglite = new PGlite();
    await pglite.exec(`
      CREATE SCHEMA IF NOT EXISTS fs;
      CREATE TABLE IF NOT EXISTS fs.meta (
        key text PRIMARY KEY,
        value jsonb NOT NULL
      );
      INSERT INTO fs.meta (key, value)
      SELECT 'control', jsonb_build_object(
        'n', 1,
        'primary', 'supabase',
        'open', true,
        'frozenAtUs', null,
        'protocol', 1,
        'switching', false,
        'rehearsal', jsonb_build_object(
          'token', 'REH-20261022T0600KST',
          'roundTripId', 'rt1',
          'startedAtUs', (extract(epoch from clock_timestamp())*1000000)::bigint - 10000000,
          'deadlineUs', (extract(epoch from clock_timestamp())*1000000)::bigint + 500000000,
          'phase', 'to_s'
        )
      )
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
    `);
    setPoolForTest(pglite);
  });

  afterEach(async () => {
    await closePool();
    setPoolForTest(null);
  });

  it('nested withTx reuses the exact same client connection', async () => {
    await withTx(async (client1) => {
      expect(getCurrentTx()?.depth).toBe(1);

      await withTx(async (client2) => {
        expect(client1).toBe(client2);
        const res = await client2.query<{ num: number }>('SELECT 123 as num;');
        expect(res.rows[0]?.num).toBe(123);
      });
    });
  });

  it('throws code 4 when request deadline is under 1000ms', async () => {
    await runWithDeadline(async () => {
      expect(() => checkDeadline()).toThrow(DbError);

      await expect(
        withTx(async () => {
          return true;
        })
      ).rejects.toMatchObject({
        code: DB_ERR_DEADLINE_EXCEEDED,
      });
    }, 500);
  });

  it('blocks writes with code 14 when epoch open is false and writes 0 rows', async () => {
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS test_leads (
        id text PRIMARY KEY,
        name text NOT NULL
      );
      UPDATE fs.meta SET value = jsonb_set(value, '{open}', 'false'::jsonb) WHERE key = 'control';
    `);

    let writeError: unknown = null;
    try {
      await withTx(async (client) => {
        await client.query("INSERT INTO test_leads (id, name) VALUES ('lead1', 'Kim');");
      });
    } catch (err) {
      writeError = err;
    }

    expect(writeError).toBeInstanceOf(DbError);
    expect((writeError as DbError).code).toBe(DB_ERR_UNAVAILABLE);

    const check = await pglite.query<{ count: string }>('SELECT count(*) as count FROM test_leads;');
    expect(Number(check.rows[0]?.count ?? 0)).toBe(0);

    // Readonly transaction skips write epoch check
    const readResult = await withRead(async (client) => {
      const r = await client.query('SELECT 1 as val;');
      return r.rows[0]?.val;
    });
    expect(readResult).toBe(1);
  });

  it('blocks writes with code 14 when epoch n mismatches', async () => {
    await pglite.query(
      `UPDATE fs.meta SET value = jsonb_set(value, '{protocol}', '999'::jsonb) WHERE key = 'control';`
    );

    await expect(
      withTx(async (client) => {
        await client.query('SELECT 1;');
      })
    ).rejects.toMatchObject({
      code: DB_ERR_UNAVAILABLE,
    });
  });

  it('maps unique constraint violation 23505 to code 6', async () => {
    await pglite.query(`
      CREATE TABLE IF NOT EXISTS test_unique (
        id text PRIMARY KEY
      );
    `);

    await withTx(async (client) => {
      await client.query("INSERT INTO test_unique (id) VALUES ('duplicate');");
    });

    await expect(
      withTx(async (client) => {
        await client.query("INSERT INTO test_unique (id) VALUES ('duplicate');");
      })
    ).rejects.toMatchObject({
      code: DB_ERR_ALREADY_EXISTS,
    });
  });

  it('retries serialization failure 40001 up to 3 times when time >= 2000ms', async () => {
    let attempts = 0;
    const result = await withTx(async () => {
      attempts++;
      if (attempts < 2) {
        const error = new Error('serialization failure');
        (error as { code?: string }).code = '40001';
        throw error;
      }
      return 'success-after-retry';
    });

    expect(attempts).toBe(2);
    expect(result).toBe('success-after-retry');
  });

  it('does NOT retry serialization failure if remaining time < 2000ms', async () => {
    let attempts = 0;
    await runWithDeadline(async () => {
      await expect(
        withTx(async () => {
          attempts++;
          const error = new Error('serialization failure');
          (error as { code?: string }).code = '40001';
          throw error;
        })
      ).rejects.toMatchObject({
        code: DB_ERR_ABORTED,
      });
    }, 1500); // 1500ms is < MIN_REMAINING_FOR_RETRY_MS (2000ms)

    expect(attempts).toBe(1);
  });

  it('throws in test mode when HTTP call / tripwire is triggered inside withTx', async () => {
    await withTx(async () => {
      expect(() => onTxHttp('https://api.external.com/pay')).toThrow(
        /External side-effect tripwire/
      );

      // Sentry or Upstash URLs are allowed
      expect(() => onTxHttp('https://o12345.ingest.sentry.io/api')).not.toThrow();
      expect(() => onTxHttp('https://upstash.io/endpoint')).not.toThrow();
    });

    // Outside transaction, onTxHttp does nothing
    expect(() => onTxHttp('https://api.external.com/pay')).not.toThrow();
  });

  it('throws code 14 when SUPABASE_DB_URL is missing and no test pool set', async () => {
    setPoolForTest(null);
    const origUrl = process.env.SUPABASE_DB_URL;
    const origEnvUrl = ENV.supabaseDbUrl;
    delete process.env.SUPABASE_DB_URL;
    (ENV as { supabaseDbUrl: string }).supabaseDbUrl = '';

    try {
      expect(() => getPool()).toThrow(DbError);
      try {
        getPool();
      } catch (e) {
        expect((e as DbError).code).toBe(DB_ERR_UNAVAILABLE);
      }
    } finally {
      if (origUrl) {
        process.env.SUPABASE_DB_URL = origUrl;
      }
      (ENV as { supabaseDbUrl: string }).supabaseDbUrl = origEnvUrl;
    }
  });

  it('maps various pg errors accurately', () => {
    expect(mapPgError({ code: '23505' }).code).toBe(DB_ERR_ALREADY_EXISTS);
    expect(mapPgError({ code: '40001' }).code).toBe(DB_ERR_ABORTED);
    expect(mapPgError({ code: '40P01' }).code).toBe(DB_ERR_ABORTED);
    expect(mapPgError({ code: '57014' }).code).toBe(DB_ERR_DEADLINE_EXCEEDED);
    expect(mapPgError({ code: '57P01' }).code).toBe(DB_ERR_UNAVAILABLE);
    expect(mapPgError({ code: 'ECONNREFUSED' }).code).toBe(DB_ERR_UNAVAILABLE);
    expect(mapPgError(new Error('canceling statement due to statement timeout')).code).toBe(
      DB_ERR_DEADLINE_EXCEEDED
    );
  });

  it('rolls back inner nested withTx writes when outer withTx fails', async () => {
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS test_nested_rollback (
        id text PRIMARY KEY,
        val text NOT NULL
      );
    `);

    await expect(
      withTx(async (client1) => {
        await client1.query("INSERT INTO test_nested_rollback VALUES ('outer', 'outerVal');");

        await withTx(async (client2) => {
          await client2.query("INSERT INTO test_nested_rollback VALUES ('inner', 'innerVal');");
        });

        throw new Error('intentional outer abort');
      })
    ).rejects.toThrow('intentional outer abort');

    const check = await pglite.query<{ count: string }>(
      'SELECT count(*) as count FROM test_nested_rollback;'
    );
    expect(Number(check.rows[0]?.count ?? 0)).toBe(0);
  });

  it('throws code 10 and writes 0 rows when withTx write is called inside withRead', async () => {
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS test_read_nested (
        id text PRIMARY KEY
      );
    `);

    let caughtErr: unknown = null;
    try {
      await withRead(async () => {
        await withTx(async (client) => {
          await client.query("INSERT INTO test_read_nested VALUES ('forbidden');");
        });
      });
    } catch (err) {
      caughtErr = err;
    }

    expect(caughtErr).toBeInstanceOf(DbError);
    expect((caughtErr as DbError).code).toBe(DB_ERR_ABORTED);
    expect((caughtErr as DbError).message).toContain('읽기 트랜잭션 안에서 쓰기 트랜잭션을 열 수 없다');

    const check = await pglite.query<{ count: string }>(
      'SELECT count(*) as count FROM test_read_nested;'
    );
    expect(Number(check.rows[0]?.count ?? 0)).toBe(0);
  });

  it('fails with read-only error and writes 0 rows on direct INSERT in withRead', async () => {
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS test_read_direct (
        id text PRIMARY KEY
      );
    `);

    await expect(
      withRead(async (client) => {
        await client.query("INSERT INTO test_read_direct VALUES ('row1');");
      })
    ).rejects.toThrow();

    const check = await pglite.query<{ count: string }>(
      'SELECT count(*) as count FROM test_read_direct;'
    );
    expect(Number(check.rows[0]?.count ?? 0)).toBe(0);
  });

  it('blocks nested writes with code 14 when epoch open is false and writes 0 rows', async () => {
    await pglite.exec(`
      CREATE TABLE IF NOT EXISTS test_epoch_nested (
        id text PRIMARY KEY
      );
      UPDATE fs.meta SET value = jsonb_set(value, '{open}', 'false'::jsonb) WHERE key = 'control';
    `);

    let caughtErr: unknown = null;
    try {
      await withTx(async (client1) => {
        await withTx(async (client2) => {
          await client2.query("INSERT INTO test_epoch_nested VALUES ('row1');");
        });
      });
    } catch (err) {
      caughtErr = err;
    }

    expect(caughtErr).toBeInstanceOf(DbError);
    expect((caughtErr as DbError).code).toBe(DB_ERR_UNAVAILABLE);

    const check = await pglite.query<{ count: string }>(
      'SELECT count(*) as count FROM test_epoch_nested;'
    );
    expect(Number(check.rows[0]?.count ?? 0)).toBe(0);
  });

  it('tracks test adapter release count: connectCount == releaseCount, doubleReleaseCount == 0 across success, failure, retry', async () => {
    // 1. Success path
    resetTestPoolStats();
    await withTx(async (client) => {
      await client.query('SELECT 1;');
    });
    let stats = getTestPoolStats();
    expect(stats.connectCount).toBe(1);
    expect(stats.releaseCount).toBe(1);
    expect(stats.doubleReleaseCount).toBe(0);
    expect(stats.activeCount).toBe(0);

    // 2. Failure path
    resetTestPoolStats();
    await expect(
      withTx(async () => {
        throw new Error('user app error');
      })
    ).rejects.toThrow('user app error');
    stats = getTestPoolStats();
    expect(stats.connectCount).toBe(1);
    expect(stats.releaseCount).toBe(1);
    expect(stats.doubleReleaseCount).toBe(0);
    expect(stats.activeCount).toBe(0);

    // 3. Retry path
    resetTestPoolStats();
    let attempts = 0;
    await withTx(async () => {
      attempts++;
      if (attempts === 1) {
        const err = new Error('serialization failure');
        (err as { code?: string }).code = '40001';
        throw err;
      }
      return 'done';
    });
    stats = getTestPoolStats();
    expect(stats.connectCount).toBe(2);
    expect(stats.releaseCount).toBe(2);
    expect(stats.doubleReleaseCount).toBe(0);
    expect(stats.activeCount).toBe(0);
  });

  it('passes no argument to release on general app error, but passes err on connection error (08006)', async () => {
    // General app error -> release() with no argument
    resetTestPoolStats();
    await expect(
      withTx(async () => {
        throw new Error('general app error');
      })
    ).rejects.toThrow('general app error');
    let stats = getTestPoolStats();
    expect(stats.lastReleaseError).toBeUndefined();

    // Connection error (SQLSTATE 08006) -> release(err) with the original error
    resetTestPoolStats();
    const connErr = new Error('connection lost');
    (connErr as { code?: string }).code = '08006';
    await expect(
      withTx(async () => {
        throw connErr;
      })
    ).rejects.toThrow();
    stats = getTestPoolStats();
    expect(stats.lastReleaseError).toBe(connErr);
  });
});
