import { describe, it, expect, vi, beforeEach } from "vitest";
import { systemConfigsRouter } from "./systemConfigs.js";

const mockConfigStore = new Map<string, any>();
const mockAuditLogs: any[] = [];
const mockSetSystemConfig = vi.fn(async (payload: any) => {
  mockConfigStore.set(payload.key, payload);
  return payload;
});

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      doc: vi.fn(() => ({
        get: vi.fn(async () => ({ exists: false })),
        set: vi.fn(),
      })),
      where: vi.fn(() => ({
        get: vi.fn(async () => ({ docs: [] })),
      })),
    })),
  },
}));

vi.mock("../db.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../db.js")>();
  return {
    ...actual,
    getSystemConfig: vi.fn(async (key: string) => {
      return mockConfigStore.get(key) ?? null;
    }),
    setSystemConfig: (payload: any) => mockSetSystemConfig(payload),
    createAuditLog: vi.fn(async (log: any) => {
      mockAuditLogs.push(log);
    }),
    listAllSystemConfigs: vi.fn(async () => []),
    listPublicSystemConfigs: actual.listPublicSystemConfigs,
    listAgentSafeSystemConfigs: actual.listAgentSafeSystemConfigs,
    isServerSecretKey: actual.isServerSecretKey,
  };
});

vi.mock("../db/intakePackets.js", () => ({
  getIntakeSchema: vi.fn(async () => null),
  saveIntakeSchema: vi.fn(async () => ({})),
}));

describe("systemConfigsRouter.save RBAC (FX-SEC1)", () => {
  beforeEach(() => {
    mockConfigStore.clear();
    mockAuditLogs.length = 0;
    mockSetSystemConfig.mockClear();
    vi.clearAllMocks();
  });

  const managerCtx: any = {
    user: {
      id: "mgr-1",
      openId: "mgr-open-id",
      role: "manager",
      name: "팀장",
      email: "mgr@coway.test",
    },
  };

  const branchManagerCtx: any = {
    user: {
      id: "bm-1",
      openId: "bm-open-id",
      role: "branch_manager",
      name: "지점장",
      email: "bm@coway.test",
    },
  };

  const agentCtx: any = {
    user: {
      id: "agent-1",
      openId: "agent-open-id",
      role: "agent",
      name: "상담원",
      email: "agent@coway.test",
    },
  };

  const presidentCtx: any = {
    user: {
      id: "pres-1",
      openId: "pres-open-id",
      role: "president",
      name: "대표",
      email: "president@coway.test",
    },
  };

  it("(a) 팀장(manager) → FORBIDDEN, 저장 함수 호출 0회", async () => {
    const caller = systemConfigsRouter.createCaller(managerCtx);
    await expect(
      caller.save({
        key: "bundle_discount",
        valueJson: { rate: 10 },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
  });

  it("(b) 지점장(branch_manager) → FORBIDDEN, 쓰기 0회", async () => {
    const caller = systemConfigsRouter.createCaller(branchManagerCtx);
    await expect(
      caller.save({
        key: "bundle_discount",
        valueJson: { rate: 10 },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
  });

  it("(c) 상담원(agent) → FORBIDDEN, 쓰기 0회", async () => {
    const caller = systemConfigsRouter.createCaller(agentCtx);
    await expect(
      caller.save({
        key: "bundle_discount",
        valueJson: { rate: 10 },
        isSecret: 0,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
  });

  it("(d) 대표(president)가 비밀 아닌 키(bundle_discount) 저장 → 성공, 쓰기 1회", async () => {
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    const result = await caller.save({
      key: "bundle_discount",
      valueJson: { rate: 10 },
      isSecret: 0,
    });

    expect(result).toEqual({ success: true });
    expect(mockSetSystemConfig).toHaveBeenCalledTimes(1);
    expect(mockSetSystemConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        key: "bundle_discount",
        valueJson: { rate: 10 },
        isSecret: 0,
        updatedBy: "pres-open-id",
      })
    );
  });

  it("(e) 대표가 비밀 키 저장 → 기존처럼 FORBIDDEN(개발자 센터 전용), 쓰기 0회", async () => {
    const caller = systemConfigsRouter.createCaller(presidentCtx);
    await expect(
      caller.save({
        key: "solapi_sms",
        valueJson: { apiKey: "secret" },
        isSecret: 1,
      })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    expect(mockSetSystemConfig).toHaveBeenCalledTimes(0);
  });
});
