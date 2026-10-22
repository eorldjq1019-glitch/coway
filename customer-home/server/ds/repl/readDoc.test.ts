import { describe, it, expect } from "vitest";
import { toReadResult } from "./readDoc.js";

describe("ds.repl.readDoc (단위)", () => {
  it("존재하는 문서 정상 변환", () => {
    const snap = {
      exists: true,
      data: () => ({ name: "Alice", count: 5 }),
      createTime: { seconds: 100, nanoseconds: 123456 },
      updateTime: { seconds: 200, nanoseconds: 654321 },
      readTime: { seconds: 250, nanoseconds: 0 },
    };
    const res = toReadResult(snap);
    expect(res.exists).toBe(true);
    expect(res.data).toEqual({ name: "Alice", count: 5 });
    expect(res.createUs).toBe(100 * 1_000_000 + 123);
    expect(res.updateUs).toBe(200 * 1_000_000 + 654);
    expect(res.readTimeUs).toBe(250 * 1_000_000);
    expect(res.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("삭제(없음) 문서 정상 변환", () => {
    const snap = {
      exists: false,
      readTime: { seconds: 300, nanoseconds: 999000 },
    };
    const res = toReadResult(snap);
    expect(res.exists).toBe(false);
    expect(res.readTimeUs).toBe(300 * 1_000_000 + 999);
    expect(res.hash).toBe("");
  });

  it("excludeFields 최상위 필드만 제거 및 해시 동일성", () => {
    const snap1 = {
      exists: true,
      data: () => ({ mfa: { enabled: true }, sub: { mfa: "keep" }, name: "A" }),
      createTime: { seconds: 1, nanoseconds: 0 },
      updateTime: { seconds: 2, nanoseconds: 0 },
      readTime: { seconds: 2, nanoseconds: 0 },
    };
    const snap2 = {
      exists: true,
      data: () => ({ mfa: { enabled: false }, sub: { mfa: "keep" }, name: "A" }),
      createTime: { seconds: 1, nanoseconds: 0 },
      updateTime: { seconds: 2, nanoseconds: 0 },
      readTime: { seconds: 2, nanoseconds: 0 },
    };
    const res1 = toReadResult(snap1, { excludeFields: ["mfa"] });
    const res2 = toReadResult(snap2, { excludeFields: ["mfa"] });
    expect(res1.data).toEqual({ sub: { mfa: "keep" }, name: "A" });
    expect(res2.data).toEqual({ sub: { mfa: "keep" }, name: "A" });
    expect(res1.hash).toBe(res2.hash);
  });

  it("키 순서만 다른 두 문서의 해시 동일", () => {
    const snap1 = {
      exists: true,
      data: () => ({ a: 1, b: 2 }),
      createTime: { seconds: 1, nanoseconds: 0 },
      updateTime: { seconds: 2, nanoseconds: 0 },
      readTime: { seconds: 2, nanoseconds: 0 },
    };
    const snap2 = {
      exists: true,
      data: () => ({ b: 2, a: 1 }),
      createTime: { seconds: 1, nanoseconds: 0 },
      updateTime: { seconds: 2, nanoseconds: 0 },
      readTime: { seconds: 2, nanoseconds: 0 },
    };
    expect(toReadResult(snap1).hash).toBe(toReadResult(snap2).hash);
  });

  it("nanos 내림 및 타임스탬프 필드 해시 안정성", () => {
    const snap = {
      exists: true,
      data: () => ({ ts: { seconds: 10, nanoseconds: 123999 } }),
      createTime: { seconds: 1, nanoseconds: 1500 },
      updateTime: { seconds: 1, nanoseconds: 1500 },
      readTime: { seconds: 1, nanoseconds: 1500 },
    };
    const res = toReadResult(snap);
    expect(res.createUs).toBe(1_000_001);
    expect(res.hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("필수 시각 누락 시 던짐", () => {
    expect(() => toReadResult({ exists: false, data: () => ({}) })).toThrow();
    expect(() => toReadResult({
      exists: true,
      data: () => ({}),
      createTime: { seconds: 1, nanoseconds: 0 },
    })).toThrow();
    expect(() => toReadResult({
      exists: true,
      data: () => ({}),
      updateTime: { seconds: 1, nanoseconds: 0 },
    })).toThrow();
  });

  it("data() 반환값이 유효한 객체가 아니면 던짐", () => {
    const makeSnap = (dataVal: unknown) => ({
      exists: true,
      data: () => dataVal,
      createTime: { seconds: 1, nanoseconds: 0 },
      updateTime: { seconds: 2, nanoseconds: 0 },
    });
    expect(() => toReadResult(makeSnap(undefined))).toThrow();
    expect(() => toReadResult(makeSnap("string"))).toThrow();
    expect(() => toReadResult(makeSnap([1, 2, 3]))).toThrow();
    expect(() => toReadResult(makeSnap(null))).toThrow();
  });

  it("snap.data() 실행 중 에러 발생 시 재시도 대상으로 전파", () => {
    const snap = {
      exists: true,
      data: () => { throw new Error("FIRESTORE_INTERNAL_ERROR"); },
      createTime: { seconds: 1, nanoseconds: 0 },
      updateTime: { seconds: 1, nanoseconds: 0 },
    };
    expect(() => toReadResult(snap)).toThrow("FIRESTORE_INTERNAL_ERROR");
  });
});
