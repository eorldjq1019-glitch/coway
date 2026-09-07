import { describe, it, expect, vi, beforeEach } from "vitest";
import { systemConfigRouter } from "./systemConfig.js";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: mockConfigStore.has(docId),
              data: () => mockConfigStore.get(docId),
            })),
            set: vi.fn(async (data: any) => {
              mockConfigStore.set(docId, data);
            }),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
      };
    }),
  },
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn(async (payload: any) => {
    mockAuditLogs.push(payload);
  }),
}));

describe("systemConfigRouter — Scale Thresholds Management", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockAuditLogs.length = 0;
    vi.clearAllMocks();
  });

  const presidentCtx: any = {
    user: { id: "p-1", openId: "pres-1", role: "president", email: "pres@coway.test" },
  };
  const managerCtx: any = {
    user: { id: "m-1", openId: "mgr-1", role: "manager", email: "mgr@coway.test" },
  };

  it("1. getScaleThresholds: 설정이 없을 때 코드 기본값 반환", async () => {
    const caller = systemConfigRouter.createCaller(managerCtx);
    const res = await caller.getScaleThresholds();
    expect(res.errorsWarn).toBe(3000);
    expect(res.errorsSentry).toBe(4500);
    expect(res.visitorsWarn).toBe(8000);
    expect(res.errorsMax).toBe(5000);
    expect(res.visitorsMax).toBe(10000);
  });

  it("2. updateScaleThresholds: 사장님 권한으로 정상 저장 및 감사로그 기록", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    const validPayload = {
      errorsWarn: 2500,
      errorsSentry: 4000,
      visitorsWarn: 7500,
      errorsMax: 6000,
      visitorsMax: 12000,
    };

    const res = await caller.updateScaleThresholds(validPayload);
    expect(res.success).toBe(true);

    const saved = mockConfigStore.get("scaleThresholds");
    expect(saved.errorsWarn).toBe(2500);
    expect(saved.errorsSentry).toBe(4000);

    expect(mockAuditLogs).toHaveLength(1);
    expect(mockAuditLogs[0].action).toBe("scale.thresholds_update");
    expect(mockAuditLogs[0].entityId).toBe("scaleThresholds");
    expect(mockAuditLogs[0].afterJson).toEqual(validPayload);
  });

  it("3. updateScaleThresholds: 오류 주의 >= Sentry 검토 순서 위반 시 400 에러", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 4500,
        errorsSentry: 4000, // warn > sentry
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("오류 임계치는 주의 < Sentry 검토 < 상한 순서여야 합니다");
  });

  it("4. updateScaleThresholds: Sentry 검토 >= 게이지 상한 순서 위반 시 400 에러", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 3000,
        errorsSentry: 5500, // sentry > max
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("오류 임계치는 주의 < Sentry 검토 < 상한 순서여야 합니다");
  });

  it("5. updateScaleThresholds: 방문자 주의 >= 상한 순서 위반 시 400 에러", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 3000,
        errorsSentry: 4500,
        visitorsWarn: 12000, // warn > max
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("방문자 임계치는 주의 < 상한 순서여야 합니다");
  });

  it("6. updateScaleThresholds: 100 미만 또는 1,000,000 초과 시 유효성 검사 실패", async () => {
    const caller = systemConfigRouter.createCaller(presidentCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 50, // < 100
        errorsSentry: 4500,
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow();
  });

  it("7. updateScaleThresholds: 매니저 권한으로 호출 시 FORBIDDEN 차단", async () => {
    const caller = systemConfigRouter.createCaller(managerCtx);
    await expect(
      caller.updateScaleThresholds({
        errorsWarn: 3000,
        errorsSentry: 4500,
        visitorsWarn: 8000,
        errorsMax: 5000,
        visitorsMax: 10000,
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");
  });
});
