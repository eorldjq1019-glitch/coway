import { AsyncLocalStorage } from 'node:async_hooks';
import { DB_ERR_DEADLINE_EXCEEDED, DbError } from './errors.js';

export interface DeadlineContext {
  deadlineAt: number;
}

export const DEFAULT_REQUEST_DEADLINE_MS = 20_000;
export const MIN_REMAINING_FOR_STATEMENT_MS = 1_000;
export const MIN_REMAINING_FOR_RETRY_MS = 2_000;

const deadlineStorage = new AsyncLocalStorage<DeadlineContext>();

export function runWithDeadline<T>(fn: () => Promise<T>, timeoutMs = DEFAULT_REQUEST_DEADLINE_MS): Promise<T> {
  const deadlineAt = Date.now() + timeoutMs;
  return deadlineStorage.run({ deadlineAt }, fn);
}

export function remainingMs(): number {
  const store = deadlineStorage.getStore();
  if (!store) {
    return DEFAULT_REQUEST_DEADLINE_MS;
  }
  return store.deadlineAt - Date.now();
}

export function checkDeadline(minRequiredMs = MIN_REMAINING_FOR_STATEMENT_MS): void {
  const remaining = remainingMs();
  if (remaining < minRequiredMs) {
    throw new DbError(
      DB_ERR_DEADLINE_EXCEEDED,
      `DEADLINE_EXCEEDED: remaining time ${remaining}ms is less than required ${minRequiredMs}ms`
    );
  }
}
