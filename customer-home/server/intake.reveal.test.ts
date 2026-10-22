import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStore: Record<string, Record<string, any>> = {};
const mockAuditLogs: any[] = [];

vi.mock("./db/featureFlags.js", () => {
  const flags = [
    {
      key: "rrn_collection",
      name: "주민등록번호 수집",
      category: "SYSTEM",
      isEnabled: true,
      disabledMessage: "꺼짐",
      targetScope: "ADMIN_ONLY",
      updatedBy: "system",
      updatedAt: new Date(),
    },
  ];
  return {
    listFeatureFlags: vi.fn(async () => flags),
    listFeatureFlagsWithState: vi.fn(async () => ({ flags, state: "fresh" })),
  };
});

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        const colObj: any = {
          doc: vi.fn((docId: string) => ({
            id: docId,
            get: vi.fn(async () => {
              const data = mockStore[colName]?.[docId];
              return { id: docId, exists: !!data, data: () => data || {} };
            }),
          })),
          add: vi.fn(async (data: any) => {
            mockAuditLogs.push({ collection: colName, ...data });
            return { id: `log-${Date.now()}` };
          }),
        };
        return colObj;
      }),
    },
  };
});

vi.mock("./db/sensitiveEnvelopes.js", () => ({
  revealSensitiveEnvelope: vi.fn(async (consultationId: string, actor: any) => {
    mockAuditLogs.push({
      action: "sensitive_envelope_reveal",
      actorId: actor.id,
      entityId: consultationId,
    });
    return { plainText: "900101-1234567", last4: "4567" };
  }),
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async (log: any) => {
    mockAuditLogs.push(log);
    return { id: `audit-${Date.now()}` };
  }),
}));

import { intakeRouter } from "./routers/intake.js";

describe("HOTFIX14: intake.reveal and intake.copy_sensitive audit log tests", () => {
  beforeEach(() => {
    mockAuditLogs.length = 0;
    for (const k of Object.keys(mockStore)) delete mockStore[k];
  });

  it("(d-1) intake.logSensitiveCopy 호출 시 action='intake.copy_sensitive' 감사로그를 남긴다", async () => {
    mockStore["consultationRequests"] = {
      "cons-copy-test": {
        id: "cons-copy-test",
        branchId: "branch-a",
        assigneeId: "agent-01",
      },
    };

    const caller = intakeRouter.createCaller({
      user: { openId: "agent-01", name: "김상담", role: "agent", email: "agent@coway.test", branchId: "branch-a" },
    } as any);

    const res = await caller.logSensitiveCopy({ consultationId: "cons-copy-test" });
    expect(res.success).toBe(true);

    const match = mockAuditLogs.find((l) => l.action === "intake.copy_sensitive");
    expect(match).toBeDefined();
    expect(match.entityId).toBe("cons-copy-test");
    expect(match.actorId).toBe("agent-01");
    expect(match.afterJson).toEqual({ copied: true });
  });

  it("(d-2) intake.revealSensitive 호출 시 감사로그가 정상 기록된다", async () => {
    mockStore["consultationRequests"] = {
      "cons-reveal-test": {
        id: "cons-reveal-test",
        branchId: "branch-a",
        assigneeId: "agent-02",
      },
    };

    const caller = intakeRouter.createCaller({
      user: { openId: "agent-02", name: "이상담", role: "agent", branchId: "branch-a" },
    } as any);

    const res = await caller.revealSensitive({ consultationId: "cons-reveal-test" });
    expect(res.plainText).toBe("900101-1234567");

    const match = mockAuditLogs.find((l) => l.action === "sensitive_envelope_reveal");
    expect(match).toBeDefined();
    expect(match.entityId).toBe("cons-reveal-test");
  });
});
