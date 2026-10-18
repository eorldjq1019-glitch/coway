import { describe, it, expect } from 'vitest';
import { Timestamp } from 'firebase-admin/firestore';
import {
  encodeDoc,
  decodeDoc,
  canonicalJson,
  docHash,
  type TimestampLike,
} from './codec.js';

describe('codec: encodeDoc & decodeDoc', () => {
  it('preserves microsecond precision on round-trip', () => {
    // 1700000000 seconds + 123456000 nanoseconds -> 123456 microseconds
    const tsInput = {
      _seconds: 1700000000,
      _nanoseconds: 123456000,
    };

    const encoded = encodeDoc(tsInput) as { $ts: number };
    expect(encoded).toEqual({ $ts: 1700000000123456 });

    const decoded = decodeDoc(encoded) as TimestampLike;
    expect(decoded.seconds).toBe(1700000000);
    expect(decoded.nanoseconds).toBe(123456000);
    expect(decoded._seconds).toBe(1700000000);
    expect(decoded._nanoseconds).toBe(123456000);
    expect(decoded.toMillis()).toBe(1700000000123);
    expect(decoded.toDate().getTime()).toBe(1700000000123);
  });

  it('rejects Timestamp-like with toMillis() alone as plain map (unsupported function)', () => {
    const tsInput = {
      toMillis: () => 1600000000500,
    };
    expect(() => encodeDoc(tsInput)).toThrow(/Unsupported type for encodeDoc: function/);
  });

  it('round-trips real firebase Timestamp.fromMillis(1700000000123) instance to $ts in µs', () => {
    const ts = Timestamp.fromMillis(1700000000123);
    const encoded = encodeDoc(ts) as { $ts: number };
    expect(encoded).toEqual({ $ts: 1700000000123000 });
    const decoded = decodeDoc(encoded) as TimestampLike;
    expect(decoded.seconds).toBe(1700000000);
    expect(decoded.nanoseconds).toBe(123000000);
    expect(decoded.toMillis()).toBe(1700000000123);
    expect(encodeDoc(decoded)).toEqual({ $ts: 1700000000123000 });
  });

  it('throws when Timestamp instance is disguised with $evil property', () => {
    const evilTs = Object.assign(Timestamp.fromMillis(1), { $evil: 1 });
    expect(() => encodeDoc(evilTs)).toThrow(/Forbidden key starting with \$/);
  });

  it('throws on {_seconds: 1, _nanoseconds: 0, $evil: 1}', () => {
    expect(() => encodeDoc({ _seconds: 1, _nanoseconds: 0, $evil: 1 })).toThrow(
      /Forbidden key starting with \$/
    );
  });

  it('treats non-integer {seconds: 1.5, nanoseconds: 0} as plain map', () => {
    const input = { seconds: 1.5, nanoseconds: 0 };
    const encoded = encodeDoc(input);
    expect(encoded).toEqual({ seconds: 1.5, nanoseconds: 0 });
    const decoded = decodeDoc(encoded);
    expect(decoded).toEqual({ seconds: 1.5, nanoseconds: 0 });
  });

  it('accepts JS Date and encodes to $ts in microseconds', () => {
    const d = new Date(1650000000000);
    const encoded = encodeDoc(d);
    expect(encoded).toEqual({ $ts: 1650000000000000 });
  });

  it('passes boundary safe integers ±2^53−1 and throws on 2^53', () => {
    const maxSafe = Number.MAX_SAFE_INTEGER; // 9007199254740991
    const minSafe = Number.MIN_SAFE_INTEGER; // -9007199254740991

    expect(encodeDoc({ val: maxSafe })).toEqual({ val: maxSafe });
    expect(encodeDoc({ val: minSafe })).toEqual({ val: minSafe });

    const tooBig = 2 ** 53; // 9007199254740992
    expect(() => encodeDoc({ val: tooBig })).toThrow(/safe range/);

    const tooNegative = -(2 ** 53);
    expect(() => encodeDoc({ val: tooNegative })).toThrow(/safe range/);
  });

  it('throws when object has key starting with $', () => {
    expect(() => encodeDoc({ $x: 123 })).toThrow(/Forbidden key starting with \$/);
    expect(() => encodeDoc({ nested: { $badKey: 'value' } })).toThrow(
      /Forbidden key starting with \$/
    );
  });

  it('throws on object with extra keys starting with $ (e.g. {seconds, nanoseconds, $evil})', () => {
    expect(() => encodeDoc({ seconds: 1, nanoseconds: 0, $evil: 1 })).toThrow(
      /Forbidden key starting with \$/
    );
  });

  it('treats timestamp-like with extra non-$ keys as plain map and round-trips', () => {
    const input = { seconds: 1, nanoseconds: 0, extra: 2 };
    const encoded = encodeDoc(input);
    expect(encoded).toEqual({ seconds: 1, nanoseconds: 0, extra: 2 });
    const decoded = decodeDoc(encoded);
    expect(decoded).toEqual({ seconds: 1, nanoseconds: 0, extra: 2 });
  });

  it('throws in decodeDoc when $ts is outside safe integer range', () => {
    expect(() => decodeDoc({ $ts: 2 ** 53 })).toThrow(/safe integer/);
    expect(() => decodeDoc({ $ts: -(2 ** 53) })).toThrow(/safe integer/);
  });

  it('throws in decodeDoc when object has $ts along with other keys', () => {
    expect(() => decodeDoc({ $ts: 1, x: 1 })).toThrow(/cannot have other keys/);
  });

  it('preserves microseconds from firebase Timestamp(1, 123456789)', () => {
    const ts = new Timestamp(1, 123456789);
    const encoded = encodeDoc(ts) as { $ts: number };
    // 1 second = 1,000,000 µs; 123456789 ns = 123,456 µs -> total 1123456 µs
    expect(encoded).toEqual({ $ts: 1123456 });
  });

  it('decodes negative $ts (before 1970) with normalized positive nanoseconds and round-trips', () => {
    // $ts = -1 µs -> seconds = -1, nanoseconds = 999999000
    const decoded = decodeDoc({ $ts: -1 }) as TimestampLike;
    expect(decoded.seconds).toBe(-1);
    expect(decoded.nanoseconds).toBe(999999000);
    const reEncoded = encodeDoc(decoded);
    expect(reEncoded).toEqual({ $ts: -1 });
  });
});

describe('codec: canonicalJson', () => {
  it('sorts keys alphabetically at all levels and omits undefined', () => {
    const obj1 = { z: 1, a: 2, m: { y: 'hello', b: 'world', drop: undefined } };
    const json1 = canonicalJson(obj1);
    expect(json1).toBe('{"a":2,"m":{"b":"world","y":"hello"},"z":1}');
  });

  it('produces shortest number format and handles bigints and arrays', () => {
    const input = { nums: [1.5, 10, BigInt(100)], text: 'sample' };
    const json = canonicalJson(input);
    expect(json).toBe('{"nums":[1.5,10,100],"text":"sample"}');
  });
});

describe('codec: docHash', () => {
  it('is deterministic for identical data', () => {
    const docA = {
      data: { name: 'lead', age: 30 },
      create_us: BigInt(1000000),
      update_us: BigInt(2000000),
    };
    const docB = {
      data: { age: 30, name: 'lead' },
      create_us: '1000000',
      update_us: '2000000',
    };
    expect(docHash(docA)).toBe(docHash(docB));
  });

  it('distinguishes 1µs difference in metadata', () => {
    const base = {
      data: { status: 'active' },
      create_us: BigInt('1000000000000000'),
      update_us: BigInt('1000000000000000'),
    };
    const diffCreate = {
      ...base,
      create_us: BigInt('1000000000000001'), // +1 µs
    };
    const diffUpdate = {
      ...base,
      update_us: BigInt('1000000000000001'), // +1 µs
    };

    const hashBase = docHash(base);
    const hashDiffCreate = docHash(diffCreate);
    const hashDiffUpdate = docHash(diffUpdate);

    expect(hashDiffCreate).not.toBe(hashBase);
    expect(hashDiffUpdate).not.toBe(hashBase);
    expect(hashDiffCreate).not.toBe(hashDiffUpdate);
  });
});
