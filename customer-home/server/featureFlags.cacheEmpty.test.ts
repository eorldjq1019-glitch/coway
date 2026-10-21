import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const getMock = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: () => ({ get: getMock }) },
}));

async function load() {
  vi.resetModules();
  return import("./db/featureFlags.js");
}

describe("featureFlags empty snapshot cache", () => {
  beforeEach(() => {
    getMock.mockReset();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-22T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("빈 스냅샷 반환 시 30초 내 재호출은 get()을 다시 부르지 않고, 30초 후에는 다시 부른다", async () => {
    getMock.mockResolvedValue({ empty: true, docs: [] });
    const { listFeatureFlags } = await load();

    const res1 = await listFeatureFlags();
    expect(res1.length).toBeGreaterThan(0);
    expect(getMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-10-22T00:00:10Z"));
    const res2 = await listFeatureFlags();
    expect(res2.length).toBeGreaterThan(0);
    expect(getMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-10-22T00:00:31Z"));
    const res3 = await listFeatureFlags();
    expect(res3.length).toBeGreaterThan(0);
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it("비어 있지 않은 스냅샷도 30초 내 재호출 시 get()을 다시 부르지 않고, 30초 후에는 다시 부른다", async () => {
    getMock.mockResolvedValue({
      empty: false,
      docs: [{ id: "online_quote", data: () => ({ isEnabled: false }) }],
    });
    const { listFeatureFlags } = await load();

    const res1 = await listFeatureFlags();
    expect(res1.length).toBeGreaterThan(0);
    expect(getMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-10-22T00:00:10Z"));
    await listFeatureFlags();
    expect(getMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-10-22T00:00:31Z"));
    await listFeatureFlags();
    expect(getMock).toHaveBeenCalledTimes(2);
  });
});
