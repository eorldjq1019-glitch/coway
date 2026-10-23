import { describe, expect, it, vi, beforeEach } from "vitest";
import { ymdKst } from "../shared/kst.js";

const activitiesStore: any[] = [];
const auditStore: any[] = [];
const consultationStore = new Map<string, any>();
const userStore = new Map<string, any>();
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
    _isDoc: true, id,
    get: vi.fn(async () => ({ exists: consultationStore.has(id), id, data: () => consultationStore.get(id) })),
    set: vi.fn(async (data: any, options?: { merge?: boolean }) => mockSet(id, data, options)),
  }),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      where: vi.fn((field: string, op: string, val: any) => ({
        limit: vi.fn(() => ({
          get: vi.fn(async () => {
            const matched: any[] = [];
            for (const [id, data] of userStore.entries()) {
              if (data[field] === val || id === val) matched.push({ id, data: () => data });
            }
            return { empty: matched.length === 0, size: matched.length, docs: matched };
          }),
        })),
      })),
      doc: vi.fn((docId: string) => ({
        get: vi.fn(async () => ({ exists: userStore.has(docId), data: () => userStore.get(docId) })),
      })),
    })),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async (docRef: any) => (docRef?._isDoc ? await docRef.get() : { exists: false, data: () => null })),
        set: vi.fn((docRef: any, data: any, options?: any) => { if (docRef?._isDoc) docRef.set(data, options); }),
        update: vi.fn(),
      };
      return await fn(tx);
    }),
  },
}));

vi.mock("./db/crmActivities.js", () => ({
  addCrmActivity: async (act: any) => { activitiesStore.push(act); return { id: `act-${activitiesStore.length}` }; },
}));

vi.mock("./db/admin.js", () => ({
  createAuditLog: async (log: any) => { auditStore.push(log); return { id: `audit-${auditStore.length}` }; },
}));

import { dispatchNextAvailableAgent, prepareSmsTemplate } from "./db/crmDispatcher.js";

describe("crmDispatcher 배정 엔진 및 SMS 템플릿 검증", () => {
  beforeEach(() => {
    activitiesStore.length = 0;
    auditStore.length = 0;
    consultationStore.clear();
    userStore.clear();
    mockAgents = [];
    mockSet.mockClear();

    userStore.set("agent-busy", { openId: "agent-busy", name: "바쁜상담원", role: "agent", status: "active" });
    userStore.set("agent-free", { openId: "agent-free", name: "한가한상담원", role: "agent", status: "active" });
    userStore.set("agent-mid", { openId: "agent-mid", name: "보통상담원", role: "agent", status: "active" });
    userStore.set("agent-1", { openId: "agent-1", name: "상담원1", role: "agent", status: "active" });
  });

  it("출근 상담원이 없으면 배정에 실패하고 쓰기가 0회 실행된다", async () => {
    mockAgents = [];
    await expect(dispatchNextAvailableAgent("gangnam", "c-100")).rejects.toThrow("배정할 수 있는 상담원이 없습니다(전원 휴가·점검 계정 제외).");
    expect(mockSet).not.toHaveBeenCalled();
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
    expect(mockSet).toHaveBeenCalledWith("c-100", expect.objectContaining({ assignedToUserId: "agent-free", branchId: "gangnam" }), { merge: true });
    const saved = consultationStore.get("c-100");
    expect(saved.assignedToUserId).toBe("agent-free");
    expect(saved.branchId).toBe("gangnam");
    expect(activitiesStore).toHaveLength(1);
    expect(activitiesStore[0].consultationId).toBe("c-100");
    expect(activitiesStore[0].note).toContain("한가한상담원");
  });

  it("휴가자(assignPausedUntil >= today)는 제외하고 배정된다", async () => {
    const today = ymdKst();
    mockAgents = [
      { openId: "agent-busy", name: "바쁜상담원", todayCallCount: 1, assignPausedUntil: today },
      { openId: "agent-free", name: "한가한상담원", todayCallCount: 5, assignPausedUntil: null },
    ];
    const result = await dispatchNextAvailableAgent("gangnam", "c-101");
    expect(result.assignedToUserId).toBe("agent-free");
    expect(mockSet).toHaveBeenCalledWith("c-101", expect.objectContaining({ assignedToUserId: "agent-free" }), { merge: true });
  });

  it("미래 휴가(from 내일) 직원은 오늘 배정됨 / 기간 중이면 제외 / 기존 데이터(from 없음, until 오늘) 제외", async () => {
    const today = ymdKst();
    const tomorrow = ymdKst(new Date(Date.now() + 86400000));
    const nextWeek = ymdKst(new Date(Date.now() + 7 * 86400000));
    const yesterday = ymdKst(new Date(Date.now() - 86400000));
    userStore.set("agent-future", { openId: "agent-future", name: "미래휴가상담원", role: "agent", status: "active" });
    mockAgents = [
      { openId: "agent-future", name: "미래휴가상담원", todayCallCount: 10, assignPauseFrom: tomorrow, assignPausedUntil: nextWeek },
      { openId: "agent-during", name: "휴가중상담원", todayCallCount: 1, assignPauseFrom: yesterday, assignPausedUntil: nextWeek },
      { openId: "agent-legacy", name: "기존휴가상담원", todayCallCount: 2, assignPausedUntil: today },
    ];
    const result = await dispatchNextAvailableAgent("gangnam", "c-future");
    expect(result.assignedToUserId).toBe("agent-future");
    expect(mockSet).toHaveBeenCalledWith("c-future", expect.objectContaining({ assignedToUserId: "agent-future" }), { merge: true });
  });

  it("전원 휴가인 경우 배정에 실패하고 쓰기가 0회 실행된다", async () => {
    const today = ymdKst();
    mockAgents = [{ openId: "agent-busy", name: "바쁜상담원", todayCallCount: 1, assignPausedUntil: today }];
    await expect(dispatchNextAvailableAgent("gangnam", "c-102")).rejects.toThrow("배정할 수 있는 상담원이 없습니다(전원 휴가·점검 계정 제외).");
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("점검 계정 또는 비활성 계정이 선택될 경우 assertAssignableUser에 의해 차단되고 쓰기가 0회 실행된다", async () => {
    mockAgents = [{ openId: "agent-sys", name: "점검상담원", todayCallCount: 0 }];
    userStore.set("agent-sys", { openId: "agent-sys", name: "점검상담원", role: "agent", status: "active", systemAccount: true });
    await expect(dispatchNextAvailableAgent("gangnam", "c-103")).rejects.toThrow("점검 계정이나 비활성 계정에는 상담을 배정할 수 없습니다.");
    expect(mockSet).not.toHaveBeenCalled();
  });

  it("SMS 템플릿 준비 시 고객명 치환, 전화번호 마스킹 및 감사로그가 생성된다", async () => {
    const res = await prepareSmsTemplate({
      consultationId: "c-200", templateType: "quote_schedule", actorId: "agent-01",
      actorName: "김상담", customerName: "홍길동", customerPhone: "01012345678",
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
    await expect(dispatchNextAvailableAgent("gangnam", "c-cancelled")).rejects.toThrow("이미 취소되거나 완료된 상담은 배정할 수 없습니다.");
    expect(mockSet).not.toHaveBeenCalled();
  });
});
