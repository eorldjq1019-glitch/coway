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

class Timestamp implements TimestampLike {
  constructor(
    readonly seconds: number,
    readonly nanoseconds: number
  ) {}
  get _seconds(): number { return this.seconds; }
  get _nanoseconds(): number { return this.nanoseconds; }
  toDate(): Date { return new Date(this.toMillis()); }
  toMillis(): number {
    return Math.floor(this.seconds * 1000 + this.nanoseconds / 1_000_000);
  }
  isEqual(other: unknown): boolean {
    const o = other as { seconds?: number; nanoseconds?: number; toMillis?: () => number } | null;
    if (o && typeof o.seconds === 'number' && typeof o.nanoseconds === 'number') {
      return o.seconds === this.seconds && o.nanoseconds === this.nanoseconds;
    }
    return typeof o?.toMillis === 'function' && o.toMillis() === this.toMillis();
  }
}

function isTimestampLike(val: unknown): boolean {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const keys = Object.keys(val);
  if (keys.length !== 2) return false;
  const v = val as Record<string, unknown>;
  if (keys.includes('_seconds') && keys.includes('_nanoseconds')) {
    return Number.isInteger(v._seconds) && Number.isInteger(v._nanoseconds);
  }
  if (keys.includes('seconds') && keys.includes('nanoseconds')) {
    return Number.isInteger(v.seconds) && Number.isInteger(v.nanoseconds);
  }
  return false;
}

function timestampToMicros(ts: unknown): number {
  const v = ts as {
    seconds?: number;
    nanoseconds?: number;
    _seconds?: number;
    _nanoseconds?: number;
  };
  const sec = v._seconds ?? v.seconds;
  const nsec = v._nanoseconds ?? v.nanoseconds;

  if (typeof sec === 'number' && typeof nsec === 'number') {
    const s = BigInt(sec);
    const ns = BigInt(nsec);
    const us = s * B_MILLION + ns / B_THOUSAND;
    return validateSafeInteger(us);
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

  if ('$ts' in obj) {
    if (keys.length !== 1) {
      throw new Error(`Invalid timestamp doc: object with $ts cannot have other keys (${keys.join(', ')})`);
    }
    const tsVal = obj.$ts;
    if (typeof tsVal !== 'number' || !Number.isSafeInteger(tsVal)) {
      throw new Error(`Invalid timestamp doc: $ts must be a safe integer, got ${tsVal}`);
    }
    const seconds = Math.floor(tsVal / 1_000_000);
    const nanoseconds = Math.floor((tsVal - seconds * 1_000_000) * 1_000);
    return new Timestamp(seconds, nanoseconds);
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
