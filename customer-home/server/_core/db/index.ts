export {
  DbError,
  mapPgError,
  isConnectionError,
  DB_ERR_DEADLINE_EXCEEDED,
  DB_ERR_ALREADY_EXISTS,
  DB_ERR_ABORTED,
  DB_ERR_UNAVAILABLE,
  type DbErrorCode,
} from './errors.js';

export {
  getPool,
  setPoolForTest,
  closePool,
  getTestPoolStats,
  resetTestPoolStats,
  type DbPoolLike,
  type DbClientLike,
  type QueryResultLike,
  type TestPoolStats,
} from './pool.js';

export {
  runWithDeadline,
  remainingMs,
  checkDeadline,
  DEFAULT_REQUEST_DEADLINE_MS,
  MIN_REMAINING_FOR_STATEMENT_MS,
  MIN_REMAINING_FOR_RETRY_MS,
  type DeadlineContext,
} from './deadline.js';

export {
  MIGRATION_EPOCH,
  getMigrationEpoch,
  assertWritable,
  type EpochMetaValue,
} from './epoch.js';

export {
  getCurrentTx,
  runInTxContext,
  onTxHttp,
  installTxTripwire,
  type TxContext,
} from './txContext.js';

export {
  withTx,
  withRead,
  type TxOptions,
} from './withTx.js';

export {
  encodeDoc,
  decodeDoc,
  canonicalJson,
  docHash,
  type TimestampLike,
  type DocForHash,
} from './codec.js';
