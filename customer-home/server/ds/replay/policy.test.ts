import { describe, it, expect } from "vitest";
import {
  REPLAY_LEASE_MS,
  REPLAY_HEARTBEAT_MS,
  REPLAY_TASK_CAP_MS,
  REPLAY_GRACE_MS,
  REPLAY_DEFAULT_DEADLINE_MS,
  REPLAY_QUERY_LIMIT,
  REPLAY_MAX_ATTEMPTS,
  REPLAY_POISON_CLAIMS,
  computeBackoffMs,
  shouldFail,
} from "./policy.js";

describe("ds.replay.policy (단위)", () => {
  it("상수 불변성 검증", () => {
    expect(REPLAY_LEASE_MS).toBe(120_000);
    expect(REPLAY_HEARTBEAT_MS).toBe(30_000);
    expect(REPLAY_TASK_CAP_MS).toBe(20_000);
    expect(REPLAY_GRACE_MS).toBe(5_000);
    expect(REPLAY_DEFAULT_DEADLINE_MS).toBe(30_000);
    expect(REPLAY_QUERY_LIMIT).toBe(50);
    expect(REPLAY_MAX_ATTEMPTS).toBe(6);
    expect(REPLAY_POISON_CLAIMS).toBe(5);
  });

  it("백오프 경계 및 상한 검증", () => {
    // attempts 0: 10분 * 2^0 = 10분 = 600,000ms
    expect(computeBackoffMs(0)).toBe(600_000);
    // attempts 1: 10분 * 2^1 = 20분 = 1,200,000ms
    expect(computeBackoffMs(1)).toBe(1_200_000);
    // attempts 5: 10분 * 32 = 320분 = 19,200,000ms < 6시간(21,600,000ms)
    expect(computeBackoffMs(5)).toBe(19_200_000);
    // attempts 6: 10분 * 64 = 640분 -> cap 6시간 = 21,600,000ms
    expect(computeBackoffMs(6)).toBe(21_600_000);
    // large value cap 6시간
    expect(computeBackoffMs(100)).toBe(21_600_000);

    // 음수, 소수, NaN throws
    expect(() => computeBackoffMs(-1)).toThrow();
    expect(() => computeBackoffMs(1.5)).toThrow();
    expect(() => computeBackoffMs(NaN)).toThrow();
  });

  it("shouldFail: 6번째 시도(attempts >= 6)에서 failed 판정", () => {
    expect(shouldFail(0)).toBe(false);
    expect(shouldFail(5)).toBe(false);
    expect(shouldFail(6)).toBe(true);
    expect(shouldFail(7)).toBe(true);
  });
});
