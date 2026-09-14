// ponytail: 인스턴스 메모, 서버리스 인스턴스마다 별도 — 다중 인스턴스면 Redis

interface CacheEntry<T> {
  value?: T;
  hasValue?: boolean;
  expiresAt: number;
  inFlight?: Promise<T>;
}

const cache = new Map<string, CacheEntry<unknown>>();
const MAX_CACHE_SIZE = 200;

function sweepExpired(now: number): void {
  cache.forEach((v, k) => {
    if (v.expiresAt > 0 && v.expiresAt <= now && !v.inFlight) {
      cache.delete(k);
    }
  });
}

function enforceCapacity(): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    const now = Date.now();
    sweepExpired(now);
    if (cache.size >= MAX_CACHE_SIZE) {
      cache.forEach((v, k) => {
        if (cache.size >= MAX_CACHE_SIZE && !v.inFlight) {
          cache.delete(k);
        }
      });
    }
  }
}

export function memo<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const now = Date.now();
  if (cache.size > MAX_CACHE_SIZE) {
    sweepExpired(now);
  }

  const entry = cache.get(key) as CacheEntry<T> | undefined;

  if (entry) {
    if (entry.inFlight) {
      return entry.inFlight;
    }
    if (entry.expiresAt > now && entry.hasValue) {
      return Promise.resolve(entry.value as T);
    }
  }

  enforceCapacity();

  const promise = Promise.resolve()
    .then(fn)
    .then((value) => {
      cache.set(key, {
        value,
        hasValue: true,
        expiresAt: Date.now() + ttlMs,
      });
      return value;
    })
    .catch((err) => {
      cache.delete(key);
      throw err;
    });

  cache.set(key, {
    expiresAt: 0,
    inFlight: promise,
  });

  return promise;
}

export function clearMemo(): void {
  cache.clear();
}

export function getMemoCacheSize(): number {
  return cache.size;
}
