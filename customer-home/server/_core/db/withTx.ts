import { checkDeadline, remainingMs, MIN_REMAINING_FOR_RETRY_MS } from './deadline.js';
import { assertWritable } from './epoch.js';
import {
  mapPgError,
  isConnectionError,
  DB_ERR_ABORTED,
  DB_ERR_UNAVAILABLE,
  DbError,
} from './errors.js';
import { getPool, type DbClientLike } from './pool.js';
import { getCurrentTx, runInTxContext } from './txContext.js';

export interface TxOptions {
  isolation?: 'read committed' | 'serializable';
  readonly?: boolean;
  expectedProtocol?: number;
}

export async function withTx<T>(
  fn: (client: DbClientLike) => Promise<T>,
  options?: TxOptions
): Promise<T> {
  const current = getCurrentTx();
  if (current) {
    if (current.readonly && !options?.readonly) {
      throw new DbError(
        DB_ERR_ABORTED,
        '읽기 트랜잭션 안에서 쓰기 트랜잭션을 열 수 없다'
      );
    }
    if (!current.readonly && !current.epochChecked) {
      await assertWritable(current.client, options?.expectedProtocol);
      current.epochChecked = true;
    }
    return await runInTxContext(
      {
        ...current,
        depth: current.depth + 1,
      },
      () => fn(clientCurrent(current.client))
    );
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

    let releaseError: Error | undefined = undefined;
    try {
      const remaining = remainingMs();
      const stmtTimeout = Math.min(8000, Math.max(100, remaining - 500));

      const isSerializable = options?.isolation === 'serializable';
      const isReadOnly = Boolean(options?.readonly);

      let beginSql = 'BEGIN;';
      if (isSerializable && isReadOnly) {
        beginSql = 'BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE READ ONLY;';
      } else if (isSerializable) {
        beginSql = 'BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;';
      } else if (isReadOnly) {
        beginSql = 'BEGIN READ ONLY;';
      }

      await client.query(beginSql);
      await client.query(`SET LOCAL statement_timeout = ${stmtTimeout};`);

      if (!options?.readonly) {
        await assertWritable(client, options?.expectedProtocol);
      }

      const result = await runInTxContext(
        {
          client,
          depth: 1,
          readonly: options?.readonly,
          epochChecked: !options?.readonly,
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

      if (isConnectionError(err)) {
        releaseError = err instanceof Error ? err : new Error(String(err));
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
      if (releaseError) {
        client.release(releaseError);
      } else {
        client.release();
      }
    }
  }

  if (lastError instanceof DbError) {
    throw lastError;
  }
  throw mapPgError(lastError);
}

function clientCurrent(c: DbClientLike): DbClientLike {
  return c;
}

export async function withRead<T>(
  fn: (client: DbClientLike) => Promise<T>
): Promise<T> {
  return withTx(fn, { readonly: true });
}
