import { createHash } from 'node:crypto';

export interface TimestampLike {
  seconds: number;
  nanoseconds: number;
  _seconds?: number;
  _nanoseconds?: number;
  toDate(): Date;
  toMillis(): number;
  isEqual(other: unknown): boolean;
}

const B_ZERO = BigInt(0);
const B_THOUSAND = BigInt(1000);
const B_MILLION = BigInt(1000000);
const MIN_SAFE_BIG = BigInt(Number.MIN_SAFE_INTEGER);
const MAX_SAFE_BIG = BigInt(Number.MAX_SAFE_INTEGER);

function isTimestampLike(val: unknown): boolean {
  if (typeof val !== 'object' || val === null) return false;
  const v = val as Record<string, unknown>;
  if (typeof v._seconds === 'number' && typeof v._nanoseconds === 'number') return true;
  if (typeof v.seconds === 'number' && typeof v.nanoseconds === 'number') return true;
  return typeof v.toMillis === 'function';
}

function timestampToMicros(ts: unknown): number {
  const v = ts as {
    seconds?: number;
    nanoseconds?: number;
    _seconds?: number;
    _nanoseconds?: number;
    toMillis?: () => number;
  };
  const sec = v._seconds ?? v.seconds;
  const nsec = v._nanoseconds ?? v.nanoseconds;

  if (typeof sec === 'number') {
    const s = BigInt(Math.floor(sec));
    const ns = typeof nsec === 'number' ? BigInt(Math.floor(nsec)) : B_ZERO;
    const us = s * B_MILLION + ns / B_THOUSAND;
    return validateSafeInteger(us);
  }
  if (typeof v.toMillis === 'function') {
    const ms = BigInt(Math.floor(v.toMillis()));
    return validateSafeInteger(ms * B_THOUSAND);
  }
  throw new Error('Invalid timestamp object');
}

function validateSafeInteger(val: bigint | number): number {
  const big = typeof val === 'bigint' ? val : BigInt(Math.floor(val));
  if (big < MIN_SAFE_BIG || big > MAX_SAFE_BIG) {
    throw new Error(`Integer outside safe range ±2^53−1: ${val}`);
  }
  return Number(big);
}

export function encodeDoc(val: unknown): unknown {
  if (val === null || typeof val === 'undefined') return val;

  if (typeof val === 'number') {
    if (!Number.isFinite(val) || val > Number.MAX_SAFE_INTEGER || val < Number.MIN_SAFE_INTEGER) {
      throw new Error(`Number outside safe range ±2^53−1: ${val}`);
    }
    return val;
  }
  if (typeof val === 'bigint') return validateSafeInteger(val);
  if (typeof val === 'string' || typeof val === 'boolean') return val;

  if (val instanceof Date) {
    const us = Math.floor(val.getTime() * 1000);
    return { $ts: validateSafeInteger(us) };
  }
  if (isTimestampLike(val)) {
    return { $ts: timestampToMicros(val) };
  }
  if (Array.isArray(val)) {
    return val.map((item) => encodeDoc(item));
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    const keys = Object.keys(obj);
    for (const key of keys) {
      if (key.startsWith('$')) throw new Error(`Forbidden key starting with $: "${key}"`);
    }
    const res: Record<string, unknown> = {};
    for (const key of keys) {
      const encoded = encodeDoc(obj[key]);
      if (typeof encoded !== 'undefined') res[key] = encoded;
    }
    return res;
  }
  throw new Error(`Unsupported type for encodeDoc: ${typeof val}`);
}

export function decodeDoc(val: unknown): unknown {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((item) => decodeDoc(item));

  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj);

  if (keys.length === 1 && typeof obj.$ts === 'number') {
    const usBig = BigInt(Math.floor(obj.$ts));
    const seconds = Number(usBig / B_MILLION);
    const nanoseconds = Number((usBig % B_MILLION) * B_THOUSAND);
    const millis = Number(usBig / B_THOUSAND);

    const ts: TimestampLike = {
      seconds,
      nanoseconds,
      _seconds: seconds,
      _nanoseconds: nanoseconds,
      toDate: () => new Date(millis),
      toMillis: () => millis,
      isEqual: (other: unknown) => {
        if (!other || typeof other !== 'object') return false;
        const o = other as { seconds?: number; nanoseconds?: number; toMillis?: () => number };
        if (typeof o.seconds === 'number' && typeof o.nanoseconds === 'number') {
          return o.seconds === seconds && o.nanoseconds === nanoseconds;
        }
        if (typeof o.toMillis === 'function') return o.toMillis() === millis;
        return false;
      },
    };
    return ts;
  }

  const res: Record<string, unknown> = {};
  for (const k of keys) res[k] = decodeDoc(obj[k]);
  return res;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    if (typeof value === 'undefined') return 'null';
    if (typeof value === 'bigint') return value.toString();
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => (typeof item === 'undefined' ? 'null' : canonicalJson(item)));
    return `[${items.join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  const pairs: string[] = [];
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === 'undefined') continue;
    pairs.push(`${JSON.stringify(k)}:${canonicalJson(v)}`);
  }
  return `{${pairs.join(',')}}`;
}

export interface DocForHash {
  data: unknown;
  create_us: bigint | number | string;
  update_us: bigint | number | string;
}

export function docHash(doc: DocForHash): string {
  const normalized = {
    create_us: typeof doc.create_us === 'bigint' ? doc.create_us.toString() : String(doc.create_us),
    data: encodeDoc(doc.data),
    update_us: typeof doc.update_us === 'bigint' ? doc.update_us.toString() : String(doc.update_us),
  };
  return createHash('sha256').update(canonicalJson(normalized)).digest('hex');
}
