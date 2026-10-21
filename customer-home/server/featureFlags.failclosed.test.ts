import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getMock = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: () => ({ get: getMock }) },
}));

async function load() {
  vi.resetModules();
  return import("./db/featureFlags.js");
}

describe("featureFlags 조회 실패", () => {
  let warnSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    getMock.mockReset();
    warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-13T00:00:00Z"));
  });
  afterEach(() => {
    warnSpy.mockRestore();
    vi.useRealTimers();
  });

  it("첫 조회 실패 시 throw 없이 기본값 반환, 경고 1회", async () => {
    getMock.mockRejectedValue(new Error("boom"));
    const { listFeatureFlags } = await load();
    const res = await listFeatureFlags();
    expect(res.length).toBeGreaterThan(0);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("실패 직후 재호출은 DB 를 다시 조회하지 않는다(5초 간격)", async () => {
    getMock.mockRejectedValue(new Error("boom"));
    const { listFeatureFlags } = await load();
    await listFeatureFlags();
    await listFeatureFlags();
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it("성공 뒤 실패해도 마지막 성공값을 유지한다", async () => {
    getMock.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: "excel_data_export", data: () => ({ isEnabled: false }) }],
    });
    const { listFeatureFlags } = await load();
    await listFeatureFlags();
    vi.setSystemTime(new Date("2026-10-13T00:00:31Z"));
    getMock.mockRejectedValue(new Error("down"));
    const second = await listFeatureFlags();
    expect(second.find((f) => f.key === "excel_data_export")?.isEnabled).toBe(false);
  });

  it("첫 조회 실패 상태에서 publicFlags 가 오류 없이 응답한다", async () => {
    getMock.mockRejectedValue(new Error("boom"));
    await load();
    const { featureFlagsRouter } = await import("./routers/featureFlagsRouter.js");
    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();
    expect(res.flags.length).toBeGreaterThan(0);
  });
});
