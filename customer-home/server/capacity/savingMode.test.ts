import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getSavingModeState,
  getDailyLimit,
  _resetSavingModeForTests,
} from "./savingMode.js";
import * as readMeterModule from "../_core/readMeter.js";
import * as capacityMetricsModule from "./capacityMetrics.js";
import * as featureFlagsDb from "../db/featureFlags.js";
import { firestore } from "../_core/firestore.js";
import { ymdKst } from "../../shared/kst.js";
import { capacityRouter } from "../routers/capacity.js";
import { featureFlagsRouter } from "../routers/featureFlagsRouter.js";

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

describe("savingMode", () => {
  beforeEach(() => {
    _resetSavingModeForTests();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    _resetSavingModeForTests();
    vi.restoreAllMocks();
  });

  it("기준 미만이면 on: false, 알림 생성 안 함", async () => {
    vi.spyOn(readMeterModule, "getTodayReads").mockResolvedValue(100_000);
    vi.spyOn(capacityMetricsModule, "getCapacityLimits").mockResolvedValue({
      ...capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      firestoreDailyReadsLimit: 300_000,
    });

    const createMock = vi.fn().mockResolvedValue({});
    const docMock = vi.fn().mockReturnValue({ create: createMock });
    const collectionMock = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: docMock,
    } as any);

    const testDate = new Date("2026-10-20T12:00:00+09:00");
    const state = await getSavingModeState(testDate);

    expect(state.on).toBe(false);
    expect(state.todayReads).toBe(100_000);
    expect(state.limit).toBe(300_000);
    expect(state.date).toBe(ymdKst(testDate));
    expect(collectionMock).not.toHaveBeenCalled();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("기준 이상이면 on: true, 대표 알림 1건 생성", async () => {
    vi.spyOn(readMeterModule, "getTodayReads").mockResolvedValue(350_000);
    vi.spyOn(capacityMetricsModule, "getCapacityLimits").mockResolvedValue({
      ...capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      firestoreDailyReadsLimit: 300_000,
    });

    const createMock = vi.fn().mockResolvedValue({});
    const docMock = vi.fn().mockReturnValue({ create: createMock });
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: docMock,
    } as any);

    const testDate = new Date("2026-10-20T14:00:00+09:00");
    const dateStr = ymdKst(testDate);
    const state = await getSavingModeState(testDate);

    expect(state.on).toBe(true);
    expect(state.todayReads).toBe(350_000);
    expect(state.limit).toBe(300_000);
    expect(docMock).toHaveBeenCalledWith(`savingMode_${dateStr}`);
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: "president",
        type: "capacity.firestore_reads.saving_mode",
        message: expect.stringContaining("오늘 Firestore 읽기 350000건으로 기준 300000건을 넘어 절약 모드가 켜졌습니다"),
      })
    );
  });

  it("알림 같은 날 2번째는 이미 존재하거나 create 충돌 시 무시 (에러 throw 없음)", async () => {
    vi.spyOn(readMeterModule, "getTodayReads").mockResolvedValue(400_000);
    vi.spyOn(capacityMetricsModule, "getCapacityLimits").mockResolvedValue({
      ...capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      firestoreDailyReadsLimit: 300_000,
    });

    const createMock = vi.fn().mockRejectedValue(new Error("6 ALREADY_EXISTS: Document already exists"));
    const docMock = vi.fn().mockReturnValue({ create: createMock });
    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: docMock,
    } as any);

    const testDate = new Date("2026-10-20T16:00:00+09:00");
    await expect(getSavingModeState(testDate)).resolves.toEqual({
      on: true,
      todayReads: 400_000,
      limit: 300_000,
      date: ymdKst(testDate),
    });
  });

  it("한도 캐시 5분 검증", async () => {
    const limitsSpy = vi.spyOn(capacityMetricsModule, "getCapacityLimits").mockResolvedValue({
      ...capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      firestoreDailyReadsLimit: 500_000,
    });

    const baseMs = 1700000000000;
    const limit1 = await getDailyLimit(baseMs);
    expect(limit1).toBe(500_000);
    expect(limitsSpy).toHaveBeenCalledTimes(1);

    const limit2 = await getDailyLimit(baseMs + 4 * 60_000);
    expect(limit2).toBe(500_000);
    expect(limitsSpy).toHaveBeenCalledTimes(1);

    const limit3 = await getDailyLimit(baseMs + 6 * 60_000);
    expect(limit3).toBe(500_000);
    expect(limitsSpy).toHaveBeenCalledTimes(2);
  });

  it("capacityRouter.status 응답에 savingMode 포함", async () => {
    vi.spyOn(readMeterModule, "getTodayReads").mockResolvedValue(120_000);
    vi.spyOn(capacityMetricsModule, "getCapacityLimits").mockResolvedValue({
      ...capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      firestoreDailyReadsLimit: 300_000,
    });
    vi.spyOn(capacityMetricsModule, "getCapacityMetrics").mockResolvedValue({
      metrics: [],
      limits: capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      measuredAt: new Date().toISOString(),
    });

    const caller = capacityRouter.createCaller({
      user: { role: "developer", openId: "dev-1" },
    } as any);

    const status = await caller.status();
    expect(status.savingMode).toBeDefined();
    expect(status.savingMode.todayReads).toBe(120_000);
  });

  it("capacityRouter.saveLimits zod 입력 검증 (10000~10000000)", async () => {
    const caller = capacityRouter.createCaller({
      user: { role: "developer", openId: "dev-1" },
    } as any);

    await expect(
      caller.saveLimits({ firestoreDailyReadsLimit: 5000 })
    ).rejects.toThrow();

    await expect(
      caller.saveLimits({ firestoreDailyReadsLimit: 20_000_000 })
    ).rejects.toThrow();
  });

  it("featureFlagsRouter.publicFlags 응답에 savingMode: boolean 포함", async () => {
    vi.spyOn(readMeterModule, "getTodayReads").mockResolvedValue(50_000);
    vi.spyOn(capacityMetricsModule, "getCapacityLimits").mockResolvedValue({
      ...capacityMetricsModule.DEFAULT_CAPACITY_LIMITS,
      firestoreDailyReadsLimit: 300_000,
    });
    vi.spyOn(featureFlagsDb, "listFeatureFlags").mockResolvedValue([]);

    const caller = featureFlagsRouter.createCaller({} as any);
    const res = await caller.publicFlags();
    expect(typeof res.savingMode).toBe("boolean");
    expect(res.savingMode).toBe(false);
  });
});
