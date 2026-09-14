import { describe, expect, it, vi, beforeEach } from "vitest";
import { memo, clearMemo, getMemoCacheSize } from "./db/readMemo.js";

describe("server/db/readMemo: 인스턴스 인메모리 캐시 검증", () => {
  beforeEach(() => {
    clearMemo();
    vi.clearAllMocks();
  });

  it("1. TTL 안 2회 호출 → fn 1회만 호출되고 캐시된 값을 반환한다", async () => {
    const fn = vi.fn().mockResolvedValue({ count: 42 });
    const res1 = await memo("readMemo:ttl", 1000, fn);
    const res2 = await memo("readMemo:ttl", 1000, fn);

    expect(res1).toEqual({ count: 42 });
    expect(res2).toEqual({ count: 42 });
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("2. TTL 지난 뒤 호출 → fn이 2회 호출된다", async () => {
    vi.useFakeTimers();
    try {
      const fn = vi.fn()
        .mockResolvedValueOnce("first")
        .mockResolvedValueOnce("second");

      const res1 = await memo("readMemo:expire", 100, fn);
      expect(res1).toBe("first");
      expect(fn).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(150);

      const res2 = await memo("readMemo:expire", 100, fn);
      expect(res2).toBe("second");
      expect(fn).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("3. 동시 2건 호출 → 같은 Promise를 공유(in-flight 병합)하여 fn은 1회만 호출된다", async () => {
    let resolveFn: ((val: string) => void) | undefined;
    const deferred = new Promise<string>((resolve) => {
      resolveFn = resolve;
    });
    const fn = vi.fn().mockImplementation(() => deferred);

    const p1 = memo("readMemo:concurrent", 1000, fn);
    const p2 = memo("readMemo:concurrent", 1000, fn);

    if (resolveFn) {
      resolveFn("shared-result");
    }

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBe("shared-result");
    expect(r2).toBe("shared-result");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("4. fn reject → 캐시에 남지 않고 다음 호출에서 재시도한다", async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error("network failure"))
      .mockResolvedValueOnce("recovered");

    await expect(memo("readMemo:reject", 1000, fn)).rejects.toThrow("network failure");
    expect(fn).toHaveBeenCalledTimes(1);

    const res = await memo("readMemo:reject", 1000, fn);
    expect(res).toBe("recovered");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("5. 1초 간격 2회 호출 (TTL 60초) → fn은 1회만 호출된다", async () => {
    vi.useFakeTimers();
    try {
      const fn = vi.fn().mockResolvedValue("hit");
      const res1 = await memo("readMemo:oneSec", 60000, fn);
      expect(res1).toBe("hit");
      expect(fn).toHaveBeenCalledTimes(1);

      vi.advanceTimersByTime(1000);

      const res2 = await memo("readMemo:oneSec", 60000, fn);
      expect(res2).toBe("hit");
      expect(fn).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("6. 1000회 서로 다른 ms 키 호출 → 캐시 크기는 상한(200) 이하로 유지된다", async () => {
    for (let i = 0; i < 1000; i++) {
      await memo(`readMemo:bulk:${i}`, 60000, async () => i);
    }
    expect(getMemoCacheSize()).toBeLessThanOrEqual(200);
  });

  it("7. fn 동기 throw 시 캐시 오염 없이 삭제되고(size 0) 다음 호출이 성공한다", async () => {
    let callCount = 0;
    const syncThrowFn = vi.fn().mockImplementation(() => {
      callCount++;
      if (callCount === 1) {
        throw new Error("sync failure");
      }
      return Promise.resolve("sync recovered");
    });

    await expect(memo("readMemo:syncThrow", 1000, syncThrowFn)).rejects.toThrow("sync failure");
    expect(getMemoCacheSize()).toBe(0);

    const res = await memo("readMemo:syncThrow", 1000, syncThrowFn);
    expect(res).toBe("sync recovered");
    expect(syncThrowFn).toHaveBeenCalledTimes(2);
  });
});
