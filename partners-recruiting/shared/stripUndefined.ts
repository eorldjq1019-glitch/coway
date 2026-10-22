/**
 * Recursively strips properties with `undefined` values from plain objects.
 * Preserves `null`, primitive types, and class instances (Date, Timestamp, Buffer, etc.).
 * Removes undefined elements from arrays and sanitizes nested objects within arrays.
 * Protects against circular references via a WeakSet.
 */
export function stripUndefined<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null || typeof value !== "object") {
    return value;
  }

  if (seen.has(value)) {
    return value;
  }

  if (Array.isArray(value)) {
    seen.add(value);
    const result: unknown[] = [];
    for (const item of value) {
      if (item !== undefined) {
        result.push(stripUndefined(item, seen));
      }
    }
    return result as unknown as T;
  }

  const proto = Object.getPrototypeOf(value);
  const isPlainObject = proto === null || proto === Object.prototype;
  if (!isPlainObject) {
    return value;
  }

  seen.add(value);
  const result: Record<string, unknown> = {};
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const val = record[key];
    if (val !== undefined) {
      result[key] = stripUndefined(val, seen);
    }
  }

  return result as unknown as T;
}
