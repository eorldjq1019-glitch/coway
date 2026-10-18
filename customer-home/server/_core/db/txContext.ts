import { AsyncLocalStorage } from 'node:async_hooks';
import type { DbClientLike } from './pool.js';
import { ENV } from '../env.js';

export interface TxContext {
  client: DbClientLike;
  depth: number;
  readonly?: boolean;
  epochChecked?: boolean;
  startedAt: number;
}

const txStorage = new AsyncLocalStorage<TxContext>();

export function getCurrentTx(): TxContext | undefined {
  return txStorage.getStore();
}

export function runInTxContext<T>(context: TxContext, fn: () => Promise<T>): Promise<T> {
  return txStorage.run(context, fn);
}

export function onTxHttp(url?: string): void {
  const current = getCurrentTx();
  if (!current) {
    return;
  }

  const target = url ?? 'unknown URL';
  const lower = target.toLowerCase();
  if (lower.includes('sentry') || lower.includes('upstash')) {
    return;
  }

  const isTestOrQa =
    !ENV.isProduction ||
    ENV.qaLane === 'true' ||
    ENV.isTestEnv;

  const message = `External side-effect tripwire: HTTP call (${target}) is forbidden inside transaction`;

  if (isTestOrQa) {
    throw new Error(message);
  } else {
    console.warn(`[TRIPWIRE] ${message}`);
  }
}

let tripwireInstalled = false;

export function installTxTripwire(): void {
  if (tripwireInstalled || typeof globalThis.fetch !== 'function') {
    return;
  }
  tripwireInstalled = true;
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async function patchedFetch(
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : typeof input === 'object' && input !== null && 'url' in input
            ? String((input as { url: string }).url)
            : 'unknown URL';

    onTxHttp(urlStr);
    return originalFetch(input, init);
  };
}

installTxTripwire();
