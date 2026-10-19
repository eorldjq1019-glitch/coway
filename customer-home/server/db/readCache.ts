/**
 * In-memory read cache with TTL for Firestore query optimization.
 */

interface CacheEntry<T> {
  data: T;
  cachedAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();

export async function cachedRead<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>
): Promise<T> {
  const now = Date.now();
  const existing = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (existing && now - existing.cachedAt < ttlMs) {
    return existing.data;
  }
  const fresh = await loader();
  memoryCache.set(key, { data: fresh, cachedAt: now });
  return fresh;
}

export function invalidateRead(prefix: string): void {
  memoryCache.forEach((_, k) => {
    if (k.startsWith(prefix)) {
      memoryCache.delete(k);
    }
  });
}

export function clearAllReadCache(): void {
  memoryCache.clear();
}
