import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];
let batchCommitThrows = false;
let batchCommitCount = 0;

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => ({
        doc: vi.fn((docId: string) => ({
          id: docId,
          get: vi.fn(async () => ({
            exists: mockConfigStore.has(docId),
            data: () => mockConfigStore.get(docId),
          })),
          set: vi.fn(async (data: any) => {
            mockConfigStore.set(docId, data);
          }),
        })),
        add: vi.fn(async (data: any) => {
          mockAuditLogs.push(data);
          return { id: "audit-auto-id" };
        }),
      })),
      batch: vi.fn(() => {
        const pendingOps: Array<() => void> = [];
        return {
          set: vi.fn((docRef: any, data: any) => {
            pendingOps.push(() => {
              mockConfigStore.set(docRef.id ?? "unknown", data);
            });
          }),
          commit: vi.fn(async () => {
            batchCommitCount++;
            if (batchCommitThrows) {
              throw new Error("SIMULATED_BATCH_COMMIT_FAILURE");
            }
            for (const op of pendingOps) {
              op();
            }
          }),
        };
      }),
    },
  };
});

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db.js")>();
  return {
    ...actual,
    getSystemConfig: vi.fn(async (key: string) => mockConfigStore.get(key) ?? null),
    createAuditLog: vi.fn(async (log: any) => {
      mockAuditLogs.push(log);
    }),
    listAllSystemConfigs: vi.fn(async () => []),
    listPublicSystemConfigs: actual.listPublicSystemConfigs,
    listAgentSafeSystemConfigs: actual.listAgentSafeSystemConfigs,
    isServerSecretKey: actual.isServerSecretKey,
  };
});

vi.mock("./db/publicReadCache.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./db/publicReadCache.js")>();
  return {
    ...actual,
    invalidatePublicRead: vi.fn(async () => {}),
  };
});

import { systemConfigsRouter } from "./routers/systemConfigs.js";

describe("PL-B6e-1: systemConfigs.saveMany & sla/autoAssign validation", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockAuditLogs.length = 0;
    batchCommitThrows = false;
    batchCommitCount = 0;
    vi.clearAllMocks();
  });

  const devCtx: any = {
    user: {
      id: "dev-1",
      openId: "dev-open-id",
      role: "super_admin",
      name: "개발자",
      email: "dev@coway.test",
    },
  };

  const presidentCtx: any = {
    user: {
      id: "pres-1",
      openId: "pres-open-id",
      role: "president",
      name: "대표",
      email: "pres@coway.test",
    },
  };

  const managerCtx: any = {
    user: {
      id: "mgr-1",
      openId: "mgr-open-id",
      role: "manager",
      name: "팀장",
      email: "mgr@coway.test",
    },
  };

  const defaultSla = { emergencySla: 30, normalSla: 240 };
  const defaultAutoAssign = {
    enabled: true,
    onlyOnDuty: true,
    workStart: "09:00",
    workEnd: "18:00",
  };

  it("saveMany 두 키 → batch.commit 1회·두 문서 반영", async () => {
    const caller = systemConfigsRouter.createCaller(devCtx);
    const res = await (caller as any).saveMany({
      entries: [
        { key: "sla", valueJson: defaultSla, isSecret: 0 },
        { key: "autoAssign", valueJson: defaultAutoAssign, isSecret: 0 },
      ],
    });
    expect(res).toEqual({ success: true });
    expect(batchCommitCount).toBe(1);
    expect(mockConfigStore.get("sla")).toMatchObject({
      key: "sla",
      valueJson: defaultSla,
    });
    expect(mockConfigStore.get("autoAssign")).toMatchObject({
      key: "autoAssign",
      valueJson: defaultAutoAssign,
    });
  });

  it("batch.commit 실패 → 두 문서 모두 미변경", async () => {
    batchCommitThrows = true;
    const caller = systemConfigsRouter.createCaller(devCtx);
    await expect(
      (caller as any).saveMany({
        entries: [
          { key: "sla", valueJson: defaultSla, isSecret: 0 },
          { key: "autoAssign", valueJson: defaultAutoAssign, isSecret: 0 },
        ],
      })
    ).rejects.toThrow("SIMULATED_BATCH_COMMIT_FAILURE");
    expect(batchCommitCount).toBe(1);
    expect(mockConfigStore.has("sla")).toBe(false);
    expect(mockConfigStore.has("autoAssign")).toBe(false);
  });

  it("sla emergencySla 4·121·'30' 거부, normalSla 29·1441 거부·240 통과", async () => {
    const caller = systemConfigsRouter.createCaller(devCtx);

    // emergencySla 4 거부
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "sla", valueJson: { emergencySla: 4, normalSla: 240 } }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // emergencySla 121 거부
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "sla", valueJson: { emergencySla: 121, normalSla: 240 } }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // emergencySla "30" (문자열) 거부
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "sla", valueJson: { emergencySla: "30", normalSla: 240 } }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // normalSla 29 거부
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "sla", valueJson: { emergencySla: 30, normalSla: 29 } }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // normalSla 1441 거부
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "sla", valueJson: { emergencySla: 30, normalSla: 1441 } }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // 240 통과 (화면 기본값)
    const res = await (caller as any).saveMany({
      entries: [{ key: "sla", valueJson: defaultSla }],
    });
    expect(res).toEqual({ success: true });
  });

  it("saveMany 에 home_benefits 등 다른 키 → 거부", async () => {
    const caller = systemConfigsRouter.createCaller(devCtx);
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "home_benefits", valueJson: [] }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    await expect(
      (caller as any).saveMany({
        entries: [{ key: "other_key", valueJson: {} }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("autoAssign workStart '25:00'·workStart ≥ workEnd·추가 키 거부", async () => {
    const caller = systemConfigsRouter.createCaller(devCtx);

    // workStart "25:00" 거부
    await expect(
      (caller as any).saveMany({
        entries: [{ key: "autoAssign", valueJson: { ...defaultAutoAssign, workStart: "25:00" } }],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // workStart == workEnd 거부
    await expect(
      (caller as any).saveMany({
        entries: [
          { key: "autoAssign", valueJson: { ...defaultAutoAssign, workStart: "09:00", workEnd: "09:00" } },
        ],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // workStart > workEnd 거부
    await expect(
      (caller as any).saveMany({
        entries: [
          { key: "autoAssign", valueJson: { ...defaultAutoAssign, workStart: "18:00", workEnd: "09:00" } },
        ],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });

    // 추가 키 거부 (.strict())
    await expect(
      (caller as any).saveMany({
        entries: [
          { key: "autoAssign", valueJson: { ...defaultAutoAssign, unexpectedKey: 123 } },
        ],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("같은 키 두 번 거부", async () => {
    const caller = systemConfigsRouter.createCaller(devCtx);
    await expect(
      (caller as any).saveMany({
        entries: [
          { key: "sla", valueJson: defaultSla },
          { key: "sla", valueJson: defaultSla },
        ],
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("팀장 이하 권한은 FORBIDDEN, 대표(비개발자)도 sla 개발자 전용키 접근 시 FORBIDDEN", async () => {
    const managerCaller = systemConfigsRouter.createCaller(managerCtx);
    await expect(
      (managerCaller as any).saveMany({
        entries: [{ key: "sla", valueJson: defaultSla }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const presidentCaller = systemConfigsRouter.createCaller(presidentCtx);
    await expect(
      (presidentCaller as any).saveMany({
        entries: [{ key: "sla", valueJson: defaultSla }],
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
