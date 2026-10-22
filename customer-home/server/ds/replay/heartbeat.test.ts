import { describe, it, expect, vi } from "vitest";
import { startHeartbeat } from "./heartbeat.js";

describe("ds.replay.heartbeat (단위)", () => {
  it("30초마다 포트 heartbeat 호출 (90초 3회), stop 시 타이머 정지", async () => {
    vi.useFakeTimers();
    try {
      const calls: unknown[] = [];
      const port = {
        async heartbeat(opts: unknown) {
          calls.push(opts);
          return true;
        },
      };

      const hb = startHeartbeat({
        port,
        id: "hb-1",
        owner: "worker-a",
        gen: 1,
        leaseMs: 120_000,
        intervalMs: 30_000,
        onAbort: vi.fn(),
      });

      expect(calls.length).toBe(0);

      await vi.advanceTimersByTimeAsync(30_000);
      expect(calls.length).toBe(1);

      await vi.advanceTimersByTimeAsync(30_000);
      expect(calls.length).toBe(2);

      await vi.advanceTimersByTimeAsync(30_000);
      expect(calls.length).toBe(3);

      hb.stop();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(calls.length).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it("heartbeat 가 false 반환 시 onAbort 호출", async () => {
    vi.useFakeTimers();
    try {
      const onAbort = vi.fn();
      const port = {
        async heartbeat() {
          return false;
        },
      };

      const hb = startHeartbeat({
        port,
        id: "hb-2",
        owner: "worker-b",
        gen: 2,
        leaseMs: 120_000,
        intervalMs: 30_000,
        onAbort,
      });

      await vi.advanceTimersByTimeAsync(30_000);
      expect(onAbort).toHaveBeenCalledTimes(1);
      hb.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("heartbeat 가 예외 발생 시 abort 보류, 다음 틱 성공 시 유지", async () => {
    vi.useFakeTimers();
    try {
      const onAbort = vi.fn();
      let attempt = 0;
      const port = {
        async heartbeat() {
          attempt++;
          if (attempt === 1) throw new Error("Network blip");
          return true;
        },
      };

      const hb = startHeartbeat({
        port,
        id: "hb-3",
        owner: "worker-c",
        gen: 1,
        leaseMs: 120_000,
        intervalMs: 30_000,
        onAbort,
      });

      // 1번째 틱: 예외 발생 -> onAbort 호출 안 됨
      await vi.advanceTimersByTimeAsync(30_000);
      expect(attempt).toBe(1);
      expect(onAbort).not.toHaveBeenCalled();

      // 2번째 틱: 성공 -> 정상 계속
      await vi.advanceTimersByTimeAsync(30_000);
      expect(attempt).toBe(2);
      expect(onAbort).not.toHaveBeenCalled();

      hb.stop();
    } finally {
      vi.useRealTimers();
    }
  });

  it("leaseMs <= intervalMs 또는 부적절한 값 시 throws", () => {
    const port = { heartbeat: async () => true };
    const onAbort = vi.fn();

    expect(() =>
      startHeartbeat({ port, id: "1", owner: "o", gen: 1, leaseMs: 30_000, intervalMs: 30_000, onAbort })
    ).toThrow();
    expect(() =>
      startHeartbeat({ port, id: "1", owner: "o", gen: 1, leaseMs: 20_000, intervalMs: 30_000, onAbort })
    ).toThrow();
    expect(() =>
      startHeartbeat({ port, id: "1", owner: "o", gen: 1, leaseMs: -100, intervalMs: 30_000, onAbort })
    ).toThrow();
    expect(() =>
      startHeartbeat({ port, id: "1", owner: "o", gen: 1, leaseMs: 120_000, intervalMs: 0, onAbort })
    ).toThrow();
    expect(() =>
      startHeartbeat({ port, id: "1", owner: "o", gen: 1, leaseMs: NaN, intervalMs: 30_000, onAbort })
    ).toThrow();
  });
});
