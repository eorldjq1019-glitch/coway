import { describe, it, expect } from "vitest";
import { shouldStamp } from "./lane.mjs";
import { findPort } from "./lane-port.mjs";

describe("shouldStamp", () => {
  const baseTime = 1700000000000;

  it("종료 코드 1 이면 false", () => {
    const res = shouldStamp({
      exitCode: 1,
      fileMtimeMs: baseTime + 2000,
      runStartedMs: baseTime,
      factsStartedAt: new Date(baseTime + 1000).toISOString(),
    });
    expect(res).toBe(false);
  });

  it("파일이 실행 전 시각이면 false", () => {
    const res = shouldStamp({
      exitCode: 0,
      fileMtimeMs: baseTime - 100,
      runStartedMs: baseTime,
      factsStartedAt: new Date(baseTime + 1000).toISOString(),
    });
    expect(res).toBe(false);
  });

  it("startedAt 이 옛날이면 false", () => {
    const res = shouldStamp({
      exitCode: 0,
      fileMtimeMs: baseTime + 2000,
      runStartedMs: baseTime,
      factsStartedAt: new Date(baseTime - 500).toISOString(),
    });
    expect(res).toBe(false);
  });

  it("셋 다 맞으면 true", () => {
    const res = shouldStamp({
      exitCode: 0,
      fileMtimeMs: baseTime + 2000,
      runStartedMs: baseTime,
      factsStartedAt: new Date(baseTime + 1000).toISOString(),
    });
    expect(res).toBe(true);
  });
});

describe("findPort", () => {
  it("모두 사용 중이면 null", async () => {
    const mockChecker = async () => false;
    const res = await findPort([3002, 3012], mockChecker);
    expect(res).toBeNull();
  });

  it("사용 가능한 첫 번째 포트 반환", async () => {
    const mockChecker = async (port) => port === 3012;
    const res = await findPort([3002, 3012], mockChecker);
    expect(res).toBe(3012);
  });
});
