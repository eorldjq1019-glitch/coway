import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSystemConfig = vi.fn();
vi.mock("./db/admin.systemConfig.js", () => ({ getSystemConfig: (...a: unknown[]) => getSystemConfig(...a) }));

import { getSlaMinutes, __resetSlaCache } from "./db/slaConfig.js";

describe("getSlaMinutes 시간 제한·캐시", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    getSystemConfig.mockReset();
    __resetSlaCache();
  });
  afterEach(() => vi.useRealTimers());

  it("설정 읽기가 끝나지 않아도 1.5초 뒤 기본값 240", async () => {
    getSystemConfig.mockReturnValue(new Promise(() => {}));
    const p = getSlaMinutes();
    await vi.advanceTimersByTimeAsync(2000);
    expect(await p).toBe(240);
  });

  it("연속 호출은 설정을 1회만 읽고, 캐시 초기화 후 다시 읽는다", async () => {
    getSystemConfig.mockResolvedValue({ valueJson: { normalSla: 120 } });
    expect(await getSlaMinutes()).toBe(120);
    expect(await getSlaMinutes()).toBe(120);
    expect(getSystemConfig).toHaveBeenCalledTimes(1);
    __resetSlaCache();
    await getSlaMinutes();
    expect(getSystemConfig).toHaveBeenCalledTimes(2);
  });
});
