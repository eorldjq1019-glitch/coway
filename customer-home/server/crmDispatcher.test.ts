import { describe, expect, it, vi, beforeEach } from "vitest";

const activitiesStore: any[] = [];
const auditStore: any[] = [];
const consultationStore = new Map<string, any>();
let mockAgents: any[] = [];
const mockSet = vi.fn(async (id: string, data: any, options?: { merge?: boolean }) => {
  const prev = consultationStore.get(id) || {};
  consultationStore.set(id, { ...prev, ...data });
});

vi.mock("./db/attendance.js", () => ({
  listOnDutyAgents: async () => mockAgents,
}));

vi.mock("./db/collections.js", () => ({
  consultationDoc: (id: string) => ({
    _isDoc: true,
    id,
    get: vi.fn(async () => ({ exists: consultationStore.has(id), id, data: () => consultationStore.get(id) })),
    set: vi.fn(async (data: any, options?: { merge?: boolean }) => mockSet(id, data, options)),
  }),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (docRef: any) => {
          if (docRef?._isDoc) return await docRef.get();
          return { exists: false, data: () => null };
        }),
        set: vi.fn((docRef: any, data: any, options?: any) => {
          if (docRef?._isDoc) docRef.set(data, options);
        }),
        update: vi.fn(),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./db/crmActivities.js", () => ({
  addCrmActivity: async (act: any) => {
    activitiesStore.push(act);
    return { id: `act-${activitiesStore.length}` };
  },
}));

vi.mock("./db/admin.js", () => ({
  createAuditLog: async (log: any) => {
    auditStore.push(log);
    return { id: `audit-${auditStore.length}` };
  },
}));

import { dispatchNextAvailableAgent, prepareSmsTemplate } from "./db/crmDispatcher.js";

describe("crmDispatcher 배정 엔진 및 SMS 템플릿 검증", () => {
  beforeEach(() => {
    activitiesStore.length = 0;
    auditStore.length = 0;
    consultationStore.clear();
    mockAgents = [];
    mockSet.mockClear();
  });

  it("출근 상담원이 없으면 배정에 실패한다", async () => {
    mockAgents = [];
    await expect(
      dispatchNextAvailableAgent("gangnam", "c-100")
    ).rejects.toThrow("현재 해당 지점에 근무 중(출근)인 상담원이 없습니다.");
  });

  it("Least-Loaded 알고리즘으로 당일 콜수가 가장 적은 상담원에게 배정된다", async () => {
    mockAgents = [
      { openId: "agent-busy", name: "바쁜상담원", todayCallCount: 15 },
      { openId: "agent-free", name: "한가한상담원", todayCallCount: 2 },
      { openId: "agent-mid", name: "보통상담원", todayCallCount: 8 },
    ];

    const result = await dispatchNextAvailableAgent("gangnam", "c-100");
    expect(result.assignedToUserId).toBe("agent-free");
    expect(result.assigneeName).toBe("한가한상담원");

    expect(mockSet).toHaveBeenCalledWith(
      "c-100",
      expect.objectContaining({ assignedToUserId: "agent-free", branchId: "gangnam" }),
      { merge: true }
    );

    const saved = consultationStore.get("c-100");
    expect(saved.assignedToUserId).toBe("agent-free");
    expect(saved.branchId).toBe("gangnam");

    expect(activitiesStore).toHaveLength(1);
    expect(activitiesStore[0].consultationId).toBe("c-100");
    expect(activitiesStore[0].note).toContain("한가한상담원");
  });

  it("SMS 템플릿 준비 시 고객명 치환, 전화번호 마스킹 및 감사로그가 생성된다", async () => {
    const res = await prepareSmsTemplate({
      consultationId: "c-200",
      templateType: "quote_schedule",
      actorId: "agent-01",
      actorName: "김상담",
      customerName: "홍길동",
      customerPhone: "01012345678",
    });

    expect(res.text).toContain("홍길동 고객님");
    expect(res.text).toContain("방문 맞춤 견적 일정이 확정되었습니다");
    expect(res.phoneMasked).toBe("010-****-5678");

    expect(activitiesStore).toHaveLength(1);
    expect(activitiesStore[0].type).toBe("call");

    expect(auditStore).toHaveLength(1);
    expect(auditStore[0].action).toBe("crm.prepare_sms_template");
    expect(auditStore[0].entityId).toBe("c-200");
    expect(auditStore[0].afterJson.phoneMasked).toBe("010-****-5678");
  });

  it("상담 상태가 cancelled 이면 배정이 거부되고 쓰기(set)가 실행되지 않는다", async () => {
    mockAgents = [{ openId: "agent-1", name: "상담원1", todayCallCount: 0 }];
    consultationStore.set("c-cancelled", { status: "cancelled" });

    await expect(
      dispatchNextAvailableAgent("gangnam", "c-cancelled")
    ).rejects.toThrow("이미 취소되거나 완료된 상담은 배정할 수 없습니다.");

    expect(mockSet).not.toHaveBeenCalled();
  });
});
