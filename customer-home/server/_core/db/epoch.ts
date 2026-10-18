import { DB_ERR_UNAVAILABLE, DbError } from './errors.js';
import type { DbClientLike } from './pool.js';
import { ENV } from '../env.js';

export function getMigrationEpoch(overrideEpoch?: string | number): number {
  const envVal = overrideEpoch !== undefined ? String(overrideEpoch) : ENV.migrationEpoch;
  if (envVal) {
    const parsed = parseInt(envVal, 10);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return 2;
}

export const MIGRATION_EPOCH = getMigrationEpoch();

export interface EpochMetaValue {
  n: number;
  open: boolean;
}

export async function assertWritable(
  client: DbClientLike,
  expectedEpoch = getMigrationEpoch()
): Promise<void> {
  const res = await client.query<{ value: unknown }>(
    `SELECT value FROM fs.meta WHERE key = 'epoch' FOR SHARE;`
  );

  const row = res.rows[0];
  if (!row || typeof row.value !== 'object' || row.value === null) {
    throw new DbError(
      DB_ERR_UNAVAILABLE,
      'UNAVAILABLE: write blocked by epoch fencing (epoch meta missing or invalid)'
    );
  }

  let val: EpochMetaValue;
  if (typeof row.value === 'string') {
    try {
      val = JSON.parse(row.value) as EpochMetaValue;
    } catch (parseErr) {
      throw new DbError(
        DB_ERR_UNAVAILABLE,
        'UNAVAILABLE: write blocked by epoch fencing (malformed epoch JSON)',
        parseErr
      );
    }
  } else {
    val = row.value as EpochMetaValue;
  }

  if (val.n !== expectedEpoch || val.open !== true) {
    throw new DbError(
      DB_ERR_UNAVAILABLE,
      `UNAVAILABLE: write blocked by epoch fencing (expected n=${expectedEpoch}, open=true; got n=${val.n}, open=${val.open})`
    );
  }
}
