export type DbErrorCode = 4 | 6 | 10 | 14;

export const DB_ERR_DEADLINE_EXCEEDED = 4 as const;
export const DB_ERR_ALREADY_EXISTS = 6 as const;
export const DB_ERR_ABORTED = 10 as const;
export const DB_ERR_UNAVAILABLE = 14 as const;

export class DbError extends Error {
  readonly code: DbErrorCode;
  readonly cause?: unknown;

  constructor(code: DbErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = 'DbError';
    this.code = code;
    this.cause = cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function isConnectionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') {
    return false;
  }
  const e = err as { code?: unknown; message?: unknown; cause?: unknown };
  const code = typeof e.code === 'string' ? e.code : undefined;
  if (code) {
    if (code.startsWith('08')) return true;
    if (code === '57P01' || code === '57P02' || code === '57P03') return true;
    if (
      code === 'ECONNRESET' ||
      code === 'EPIPE' ||
      code === 'ETIMEDOUT' ||
      code === 'ECONNREFUSED'
    ) {
      return true;
    }
  }
  const msg =
    typeof e.message === 'string'
      ? e.message.toLowerCase()
      : err instanceof Error
        ? err.message.toLowerCase()
        : '';
  if (msg.includes('connection terminated')) return true;
  if (e.cause && isConnectionError(e.cause)) return true;
  return false;
}

const CONNECTION_ERROR_CODES = new Set([
  '08000',
  '08003',
  '08006',
  '08001',
  '08004',
  '08007',
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'ECONNRESET',
  'EPIPE',
]);

export function mapPgError(err: unknown): DbError {
  if (err instanceof DbError) {
    return err;
  }

  if (typeof err === 'object' && err !== null) {
    const errorObj = err as { code?: unknown; message?: unknown };
    const pgCode = typeof errorObj.code === 'string' ? errorObj.code : undefined;
    const msg =
      typeof errorObj.message === 'string'
        ? errorObj.message.toLowerCase()
        : err instanceof Error
          ? err.message.toLowerCase()
          : String(err).toLowerCase();

    if (pgCode === '23505') {
      return new DbError(DB_ERR_ALREADY_EXISTS, 'ALREADY_EXISTS: unique constraint violation', err);
    }

    if (pgCode === '40001' || pgCode === '40P01') {
      return new DbError(DB_ERR_ABORTED, 'ABORTED: serialization failure or deadlock', err);
    }

    if (pgCode === '57014' || msg.includes('statement timeout') || msg.includes('canceling statement due to statement timeout')) {
      return new DbError(DB_ERR_DEADLINE_EXCEEDED, 'DEADLINE_EXCEEDED: statement timeout or canceled', err);
    }

    if (pgCode === '57P01' || pgCode === '57P02' || pgCode === '57P03') {
      return new DbError(DB_ERR_UNAVAILABLE, 'UNAVAILABLE: admin shutdown or crash', err);
    }

    if (pgCode && CONNECTION_ERROR_CODES.has(pgCode)) {
      return new DbError(DB_ERR_UNAVAILABLE, 'UNAVAILABLE: connection error', err);
    }

    if (
      msg.includes('connection') ||
      msg.includes('connect') ||
      msg.includes('timeout acquiring client') ||
      msg.includes('connection terminated')
    ) {
      return new DbError(DB_ERR_UNAVAILABLE, 'UNAVAILABLE: connection error', err);
    }
  }

  const defaultMsg = err instanceof Error ? err.message : String(err);
  return new DbError(DB_ERR_UNAVAILABLE, defaultMsg, err);
}
