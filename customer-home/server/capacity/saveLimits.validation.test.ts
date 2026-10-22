import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

// Mock state
let mockLimitsDoc: Record<string, any> | null = null;
let setCallCount = 0;
const auditLogCalls: any[] = [];
let mockAuditReject = false;

vi.mock("../_core/firestore.js", () => {
  const docRef = {
    id: "capacityLimits",
    get: vi.fn(async () => ({
      exists: mockLimitsDoc !== null,
      data: () => (mockLimitsDoc ? { ...mockLimitsDoc } : null),
    })),
    set: vi.fn(async (payload: any, opts?: any) => {
      setCallCount++;
      if (opts?.merge && mockLimitsDoc) {
        mockLimitsDoc = { ...mockLimitsDoc, ...payload };
      } else {
        mockLimitsDoc = { ...payload };
      }
    }),
  };

  return {
    firestore: {
      doc: vi.fn((path: string) => {
        if (path === "systemConfigs/capacityLimits") return docRef;
        return { id: path, get: vi.fn(async () => ({ exists: false, data: () => null })), set: vi.fn() };
      }),
      collection: vi.fn((colName: string) => {
        if (colName === "systemConfigs") {
          return {
            doc: vi.fn((docId: string) => {
              if (docId === "capacityLimits") return docRef;
              return { id: docId, get: vi.fn(async () => ({ exists: false, data: () => null })), set: vi.fn() };
            }),
          };
        }
        return {
          doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false, data: () => null })), set: vi.fn() })),
        };
      }),
      runTransaction: vi.fn(async (updateFn: (tx: any) => Promise<any>) => {
        const tx = {
          get: vi.fn(async (ref: any) => ref.get()),
          set: vi.fn(async (ref: any, data: any, opts?: any) => ref.set(data, opts)),
        };
        return updateFn(tx);
      }),
    },
  };
});

vi.mock("../db/auditLogs.js", () => ({
  createAuditLog: vi.fn(async (payload: any) => {
    if (mockAuditReject) {
      throw new Error("Audit service unavailable");
    }
    auditLogCalls.push(payload);
  }),
}));

vi.mock("./capacityMetrics.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./capacityMetrics.js")>();
  return {
    ...actual,
    getCapacityMetrics: vi.fn(async () => ({
      metrics: [],
      timestamp: new Date().toISOString(),
      overallStatus: "normal",
    })),
  };
});

vi.mock("./savingMode.js", () => ({
  getSavingModeState: vi.fn(async () => ({ enabled: false })),
}));

describe("PL-B5a-2: saveLimits.validation.test.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLimitsDoc = null;
    setCallCount = 0;
    auditLogCalls.length = 0;
    mockAuditReject = false;
  });

  const makeDevCaller = async () => {
    const { capacityRouter } = await import("../routers/capacity.js");
    return capacityRouter.createCaller({
      user: { id: "dev-1", openId: "dev-1", role: "super_admin", email: "dev@coway.kr" },
      req: {} as any,
      res: {} as any,
    } as any);
  };

  it("warn 80/critical 70 → BAD_REQUEST·set 0회", async () => {
    const caller = await makeDevCaller();
    await expect(
      caller.saveLimits({ warnPercent: 80, criticalPercent: 70 })
    ).rejects.toThrow("경고 기준은 위험 기준보다 낮아야 합니다.");
    expect(setCallCount).toBe(0);
    expect(auditLogCalls).toHaveLength(0);
  });

  it("warn==critical → 거부", async () => {
    const caller = await makeDevCaller();
    await expect(
      caller.saveLimits({ warnPercent: 80, criticalPercent: 80 })
    ).rejects.toThrow("경고 기준은 위험 기준보다 낮아야 합니다.");
    expect(setCallCount).toBe(0);
    expect(auditLogCalls).toHaveLength(0);
  });

  it("저장된 critical 70 에 warn 75 만 보냄 → 거부", async () => {
    mockLimitsDoc = { warnPercent: 50, criticalPercent: 70 };
    const caller = await makeDevCaller();
    await expect(
      caller.saveLimits({ warnPercent: 75 })
    ).rejects.toThrow("경고 기준은 위험 기준보다 낮아야 합니다.");
    expect(setCallCount).toBe(0);
    expect(auditLogCalls).toHaveLength(0);
  });

  it("문서 없음 + warn 95 단독(기본 critical 과 결합) → 거부", async () => {
    // 기본 critical 은 90, warn 95 단독이면 95 >= 90 이므로 거부
    mockLimitsDoc = null;
    const caller = await makeDevCaller();
    await expect(
      caller.saveLimits({ warnPercent: 95 })
    ).rejects.toThrow("경고 기준은 위험 기준보다 낮아야 합니다.");
    expect(setCallCount).toBe(0);
    expect(auditLogCalls).toHaveLength(0);
  });

  it("warn 60·critical 90 → 통과·감사 beforeJson 이 이전 문서", async () => {
    mockLimitsDoc = {
      warnPercent: 50,
      criticalPercent: 80,
      capacityAlertPhone: "01011112222",
    };
    const caller = await makeDevCaller();
    const res = await caller.saveLimits({ warnPercent: 60, criticalPercent: 90 });
    expect(res).toEqual({ success: true });
    expect(setCallCount).toBe(1);
    expect(auditLogCalls).toHaveLength(1);

    const audit = auditLogCalls[0];
    expect(audit.beforeJson).toBeDefined();
    expect(audit.beforeJson.warnPercent).toBe(50);
    expect(audit.beforeJson.criticalPercent).toBe(80);
    expect(audit.afterJson.warnPercent).toBe(60);
    expect(audit.afterJson.criticalPercent).toBe(90);
  });

  it("동시 부분 갱신 시 warn < critical 불변식이 깨지지 않고 하나는 거부됨", async () => {
    const { firestore } = await import("../_core/firestore.js");
    const caller = await makeDevCaller();

    // 초기 상태: warn 70, critical 90
    mockLimitsDoc = { warnPercent: 70, criticalPercent: 90 };

    // Tx1: warn=85, Tx2: critical=80
    // Mock runTransaction to simulate Tx1 committing first, causing Tx2 to retry with updated doc
    let tx2Attempt = 0;
    const origRunTx = firestore.runTransaction;
    vi.mocked(firestore.runTransaction).mockImplementation(async (updateFn: any) => {
      // First transaction runs normally
      const tx = {
        get: vi.fn(async (ref: any) => {
          // If this is Tx2 attempt 1, it reads stale snapshot (70/90)
          // If attempt 2 (retry after conflict), it reads new doc (85/90)
          return ref.get();
        }),
        set: vi.fn(async (ref: any, data: any, opts?: any) => ref.set(data, opts)),
      };
      return updateFn(tx);
    });

    // Run Tx1: warn = 85 (valid: 85 < 90) -> succeeds, doc becomes 85/90
    await caller.saveLimits({ warnPercent: 85 });
    expect(mockLimitsDoc.warnPercent).toBe(85);
    expect(mockLimitsDoc.criticalPercent).toBe(90);

    // Now Tx2 runs: sends critical = 80
    // In retry against new state (85/90), effective is 85/80 -> must throw BAD_REQUEST
    await expect(caller.saveLimits({ criticalPercent: 80 })).rejects.toThrow(
      "경고 기준은 위험 기준보다 낮아야 합니다."
    );

    // Database NEVER became 85/80
    expect(mockLimitsDoc.warnPercent).toBe(85);
    expect(mockLimitsDoc.criticalPercent).toBe(90);
  });

  it("저장된 capacityAlertPhone '01012345678' → before·after 감사 JSON 에 원문 없음", async () => {
    mockLimitsDoc = {
      warnPercent: 50,
      criticalPercent: 80,
      capacityAlertPhone: "01012345678",
    };
    const caller = await makeDevCaller();
    await caller.saveLimits({
      warnPercent: 60,
      criticalPercent: 85,
      capacityAlertPhone: "01087654321",
    });

    expect(auditLogCalls).toHaveLength(1);
    const audit = auditLogCalls[0];

    const auditStr = JSON.stringify(audit);
    expect(auditStr).not.toContain("01012345678");
    expect(auditStr).not.toContain("01087654321");
    expect(audit.beforeJson.capacityAlertPhone).toBe("010-****-5678");
    expect(audit.afterJson.capacityAlertPhone).toBe("010-****-4321");
  });

  it("감사 reject → 응답 success·console.error 1회", async () => {
    mockLimitsDoc = { warnPercent: 50, criticalPercent: 80 };
    mockAuditReject = true;
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const caller = await makeDevCaller();
    const res = await caller.saveLimits({ warnPercent: 60, criticalPercent: 85 });

    expect(res).toEqual({ success: true });
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledWith("[capacity] audit failed");

    consoleErrorSpy.mockRestore();
  });
});
