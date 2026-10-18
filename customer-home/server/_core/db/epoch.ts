import { DB_ERR_UNAVAILABLE, DbError } from './errors';
import type { DbClientLike } from './pool';

export function getMigrationEpoch(): number {
  const envVal = process.env.MIGRATION_EPOCH;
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

export async function assertWritable(client: DbClientLike): Promise<void> {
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

  const expectedEpoch = getMigrationEpoch();
  if (val.n !== expectedEpoch || val.open !== true) {
    throw new DbError(
      DB_ERR_UNAVAILABLE,
      `UNAVAILABLE: write blocked by epoch fencing (expected n=${expectedEpoch}, open=true; got n=${val.n}, open=${val.open})`
    );
  }
}
