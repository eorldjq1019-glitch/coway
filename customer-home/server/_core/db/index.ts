export {
  DbError,
  mapPgError,
  DB_ERR_DEADLINE_EXCEEDED,
  DB_ERR_ALREADY_EXISTS,
  DB_ERR_ABORTED,
  DB_ERR_UNAVAILABLE,
  type DbErrorCode,
} from './errors';

export {
  getPool,
  setPoolForTest,
  closePool,
  type DbPoolLike,
  type DbClientLike,
  type QueryResultLike,
} from './pool';

export {
  runWithDeadline,
  remainingMs,
  checkDeadline,
  DEFAULT_REQUEST_DEADLINE_MS,
  MIN_REMAINING_FOR_STATEMENT_MS,
  MIN_REMAINING_FOR_RETRY_MS,
  type DeadlineContext,
} from './deadline';

export {
  MIGRATION_EPOCH,
  getMigrationEpoch,
  assertWritable,
  type EpochMetaValue,
} from './epoch';

export {
  getCurrentTx,
  runInTxContext,
  onTxHttp,
  installTxTripwire,
  type TxContext,
} from './txContext';

export {
  withTx,
  withRead,
  type TxOptions,
} from './withTx';

export {
  encodeDoc,
  decodeDoc,
  canonicalJson,
  docHash,
  type TimestampLike,
  type DocForHash,
} from './codec';
