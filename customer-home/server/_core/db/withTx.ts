import { checkDeadline, remainingMs, MIN_REMAINING_FOR_RETRY_MS } from './deadline';
import { assertWritable } from './epoch';
import { mapPgError, DB_ERR_ABORTED, DB_ERR_UNAVAILABLE, DbError } from './errors';
import { getPool, type DbClientLike } from './pool';
import { getCurrentTx, runInTxContext } from './txContext';

export interface TxOptions {
  isolation?: 'read committed' | 'serializable';
  readonly?: boolean;
}

export async function withTx<T>(
  fn: (client: DbClientLike) => Promise<T>,
  options?: TxOptions
): Promise<T> {
  const current = getCurrentTx();
  if (current) {
    return await fn(current.client);
  }

  checkDeadline();

  const pool = getPool();
  const maxAttempts = 3;
  let attempt = 0;
  let lastError: unknown = null;

  while (attempt < maxAttempts) {
    attempt++;

    if (attempt > 1 && remainingMs() < MIN_REMAINING_FOR_RETRY_MS) {
      if (lastError instanceof DbError) {
        throw lastError;
      }
      throw mapPgError(lastError);
    }

    let client: DbClientLike;
    try {
      client = await pool.connect();
    } catch (connectErr) {
      const mapped = mapPgError(connectErr);
      if (options?.readonly && attempt === 1 && remainingMs() >= 1000) {
        lastError = connectErr;
        continue;
      }
      throw mapped;
    }

    try {
      const remaining = remainingMs();
      const stmtTimeout = Math.min(8000, Math.max(100, remaining - 500));

      const isSerializable = options?.isolation === 'serializable';
      const beginSql = isSerializable
        ? 'BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;'
        : 'BEGIN;';

      await client.query(beginSql);
      await client.query(`SET LOCAL statement_timeout = ${stmtTimeout};`);

      if (!options?.readonly) {
        await assertWritable(client);
      }

      const result = await runInTxContext(
        {
          client,
          depth: 1,
          readonly: options?.readonly,
          startedAt: Date.now(),
        },
        () => fn(client)
      );

      await client.query('COMMIT;');
      return result;
    } catch (err) {
      try {
        await client.query('ROLLBACK;');
      } catch {
        // ignore rollback error
      }

      const mapped = mapPgError(err);
      lastError = mapped;

      const isRetryableSerialization =
        mapped.code === DB_ERR_ABORTED &&
        attempt < maxAttempts &&
        remainingMs() >= MIN_REMAINING_FOR_RETRY_MS;

      const isRetryableReadConn =
        Boolean(options?.readonly) &&
        mapped.code === DB_ERR_UNAVAILABLE &&
        attempt === 1 &&
        remainingMs() >= MIN_REMAINING_FOR_RETRY_MS;

      if (isRetryableSerialization || isRetryableReadConn) {
        continue;
      }

      throw mapped;
    } finally {
      client.release();
    }
  }

  if (lastError instanceof DbError) {
    throw lastError;
  }
  throw mapPgError(lastError);
}

export async function withRead<T>(
  fn: (client: DbClientLike) => Promise<T>
): Promise<T> {
  return withTx(fn, { readonly: true });
}
