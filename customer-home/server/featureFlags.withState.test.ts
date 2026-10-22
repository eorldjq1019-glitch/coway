import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getMock = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: () => ({ get: getMock }) },
}));

async function load() {
  vi.resetModules();
  return import("./db/featureFlags.js");
}

describe("listFeatureFlagsWithState", () => {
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

  it("1. 첫 호출부터 Firestore throw → state: failed, flags 는 DEFAULT", async () => {
    getMock.mockRejectedValue(new Error("firestore down"));
    const { listFeatureFlagsWithState, DEFAULT_FLAGS } = await load() as any;
    const res = await listFeatureFlagsWithState();
    expect(res.state).toBe("failed");
    expect(res.flags).toEqual(DEFAULT_FLAGS);
  });

  it("2. 실패 직후 1초 뒤(재시도 대기 중) 재호출 → 여전히 failed (Firestore 호출 1회만)", async () => {
    getMock.mockRejectedValue(new Error("firestore down"));
    const { listFeatureFlagsWithState } = await load() as any;
    const first = await listFeatureFlagsWithState();
    expect(first.state).toBe("failed");
    expect(getMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(1000);
    const second = await listFeatureFlagsWithState();
    expect(second.state).toBe("failed");
    expect(getMock).toHaveBeenCalledTimes(1);
  });

  it("3. 성공 1회 → 31초 전진 → 두 번째 읽기 throw → state: stale, flags 는 마지막 성공값(excel_data_export=false)", async () => {
    getMock.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: "excel_data_export", data: () => ({ isEnabled: false }) }],
    });
    const { listFeatureFlagsWithState } = await load() as any;
    const first = await listFeatureFlagsWithState();
    expect(first.state).toBe("fresh");
    const firstFlag = first.flags.find((f: any) => f.key === "excel_data_export");
    expect(firstFlag?.isEnabled).toBe(false);

    vi.advanceTimersByTime(31000);
    getMock.mockRejectedValue(new Error("firestore down"));

    const second = await listFeatureFlagsWithState();
    expect(second.state).toBe("stale");
    const secondFlag = second.flags.find((f: any) => f.key === "excel_data_export");
    expect(secondFlag?.isEnabled).toBe(false);
  });

  it("4. 성공 → fresh", async () => {
    getMock.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: "excel_data_export", data: () => ({ isEnabled: true }) }],
    });
    const { listFeatureFlagsWithState } = await load() as any;
    const res = await listFeatureFlagsWithState();
    expect(res.state).toBe("fresh");
  });

  it("5. 문서 없음(빈 스냅샷) → fresh + DEFAULT", async () => {
    getMock.mockResolvedValueOnce({
      empty: true,
      docs: [],
    });
    const { listFeatureFlagsWithState, DEFAULT_FLAGS } = await load() as any;
    const res = await listFeatureFlagsWithState();
    expect(res.state).toBe("fresh");
    expect(res.flags).toEqual(DEFAULT_FLAGS);
  });

  it("6. TTL 30초 안 재호출 → Firestore 호출 0회 추가·fresh", async () => {
    getMock.mockResolvedValueOnce({
      empty: false,
      docs: [{ id: "online_quote", data: () => ({ isEnabled: true }) }],
    });
    const { listFeatureFlagsWithState } = await load() as any;
    const first = await listFeatureFlagsWithState();
    expect(first.state).toBe("fresh");
    expect(getMock).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(15000);
    const second = await listFeatureFlagsWithState();
    expect(second.state).toBe("fresh");
    expect(getMock).toHaveBeenCalledTimes(1);
  });
});
