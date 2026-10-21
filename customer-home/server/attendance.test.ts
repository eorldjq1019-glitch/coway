import { describe, it, expect, vi, beforeEach } from "vitest";
import { setAgentWorkStatus } from "./db/attendance.js";
import { autoAssignLead } from "./db/autoAssign.js";
import { ymdKst } from "../shared/kst.js";

const mockAttendanceStore = new Map<string, any>();
const mockConsultationStore = new Map<string, any>();
const mockUserStore = new Map<string, any>();

const tx = {
  get: (x: any) => x.get(),
  set: (ref: any, v: any, o?: any) => ref.set(v, o),
  update: (ref: any, v: any) => ref.update(v),
  create: (ref: any, v: any) => ref.set(v),
  getAll: (...refs: any[]) => Promise.all(refs.map((r: any) => r.get())),
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => any) => cb(tx)),
    collection: vi.fn((colName: string) => {
      if (colName === "agentAttendances") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({ exists: mockAttendanceStore.has(docId), data: () => mockAttendanceStore.get(docId) })),
            set: vi.fn(async (data: any) => { mockAttendanceStore.set(docId, data); }),
            update: vi.fn(async (data: any) => {
              const current = mockAttendanceStore.get(docId) ?? {};
              mockAttendanceStore.set(docId, { ...current, ...data });
            }),
          })),
          where: vi.fn((field: string, op: string, val: any) => {
            const queryObj = {
              where: vi.fn(() => queryObj),
              limit: vi.fn(() => queryObj),
              get: vi.fn(async () => {
                const matched: any[] = [];
                for (const [id, data] of mockAttendanceStore.entries()) {
                  if (data[field] === val) matched.push({ id, data: () => data });
                }
                return { empty: matched.length === 0, size: matched.length, docs: matched };
              }),
            };
            return queryObj;
          }),
        };
      }
      if (colName === "consultationRequests") {
        const queryObj = {
          where: vi.fn(() => queryObj),
          limit: vi.fn(() => queryObj),
          get: vi.fn(async () => ({ size: 0, docs: [] })),
        };
        return {
          doc: vi.fn((docId: string) => ({
            id: docId,
            get: vi.fn(async () => ({ exists: mockConsultationStore.has(docId), id: docId, data: () => mockConsultationStore.get(docId) })),
            set: vi.fn(async (data: any) => { mockConsultationStore.set(docId, data); }),
            update: vi.fn(async (data: any) => {
              const current = mockConsultationStore.get(docId) ?? {};
              mockConsultationStore.set(docId, { ...current, ...data });
            }),
          })),
          where: vi.fn(() => queryObj),
        };
      }
      if (colName === "systemConfigs") {
        return {
          doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: true, data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }) })) })),
        };
      }
      if (colName === "users") {
        return {
          where: vi.fn((field: string, op: string, val: any) => {
            const q = {
              limit: vi.fn(() => q),
              get: vi.fn(async () => {
                const matched: any[] = [];
                for (const [id, data] of mockUserStore.entries()) {
                  if (data[field] === val) {
                    matched.push({
                      id, exists: true, data: () => data,
                      ref: { update: vi.fn(async (d: any) => { mockUserStore.set(id, { ...data, ...d }); }) },
                    });
                  }
                }
                return { empty: matched.length === 0, size: matched.length, docs: matched };
              }),
            };
            return q;
          }),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false, data: () => null })), set: vi.fn(async () => {}), update: vi.fn(async () => {}) })),
      };
    }),
  },
}));

vi.mock("./db.js", () => ({
  listUsers: vi.fn(async () => [
    { openId: "agent-1", name: "홍길동", role: "agent", status: "active", branchId: "b1" },
    { openId: "agent-2", name: "김철수", role: "agent", status: "active", branchId: "b1" },
  ]),
  createAuditLog: vi.fn(async () => {}),
  createConsultationActivity: vi.fn(async () => {}),
}));

vi.mock("./db/notifications.js", () => ({ createNotification: vi.fn(async () => {}) }));
vi.mock("./db/admin.users.js", () => ({ upsertUser: vi.fn(async () => {}) }));

describe("M35c: attendance & autoAssign onlyOnDuty candidate integration", () => {
  beforeEach(() => {
    mockAttendanceStore.clear();
    mockConsultationStore.clear();
    mockUserStore.clear();
    vi.clearAllMocks();
  });

  it("출근 상태를 기록하면 agentAttendances 컬렉션에 반영된다", async () => {
    const record = await setAgentWorkStatus("agent-1", "b1", "on_duty");
    expect(record.openId).toBe("agent-1");
    expect(record.workStatus).toBe("on_duty");

    const todayStr = ymdKst(new Date());
    const saved = mockAttendanceStore.get(`agent-1_${todayStr}`);
    expect(saved).toBeDefined();
    expect(saved.workStatus).toBe("on_duty");
  });

  it("onlyOnDuty가 true일 때 출근(on_duty) 중인 상담원만 배정 후보에 포함된다", async () => {
    mockUserStore.set("agent-1", { openId: "agent-1", role: "agent", status: "active", branchId: "b1" });
    mockUserStore.set("agent-2", { openId: "agent-2", role: "agent", status: "active", branchId: "b1" });
    mockConsultationStore.set("consult-100", { status: "new", branchId: "b1" });

    await setAgentWorkStatus("agent-1", "b1", "on_duty");
    await setAgentWorkStatus("agent-2", "b1", "off_duty");

    const result = await autoAssignLead({ consultationId: "consult-100", customerName: "이영희", branchId: "b1" });

    expect(result.assigned).toBe(true);
    expect(result.assigneeId).toBe("agent-1");
    expect(mockConsultationStore.get("consult-100")?.assigneeId).toBe("agent-1");
    expect(mockConsultationStore.get("consult-100")?.leadStage).toBe("consulting");
    expect(mockConsultationStore.get("consult-100")?.assignedAt).toBeInstanceOf(Date);
  });

  it("출근자가 0명이어도 활성 상담원이 있으면 all_active로 순번 배정된다", async () => {
    mockUserStore.set("agent-1", { openId: "agent-1", role: "agent", status: "active", branchId: "b1" });
    mockUserStore.set("agent-2", { openId: "agent-2", role: "agent", status: "active", branchId: "b1" });
    mockConsultationStore.set("consult-200", { status: "new", branchId: "b1" });

    // 출근(on_duty) 기록이 없는 상태(출근자 0명)
    const result = await autoAssignLead({ consultationId: "consult-200", customerName: "박민수", branchId: "b1" });
    expect(result.assigned).toBe(true);
    expect(result.assigneeId).toBe("agent-1");
    expect(mockConsultationStore.get("consult-200")?.assigneeId).toBe("agent-1");
    expect(mockConsultationStore.get("consult-200")?.leadStage).toBe("consulting");
  });

  it("출근자 및 활성 상담원이 모두 없으면 배정 대기(no_agent_available) 상태를 반환한다", async () => {
    const { listUsers } = await import("./db.js");
    vi.mocked(listUsers).mockResolvedValueOnce([]);
    const result = await autoAssignLead({ consultationId: "consult-300", customerName: "박민수", branchId: "b1" });
    expect(result.assigned).toBe(false);
    expect(result.assigneeId).toBeNull();
    expect(result.reason).toBe("no_agent_available");
  });

  it("상담 상태가 cancelled이면 invalid_state_transition으로 배정 거부된다", async () => {
    mockUserStore.set("agent-1", { openId: "agent-1", role: "agent", status: "active", branchId: "b1" });
    mockConsultationStore.set("consult-100", { status: "cancelled", branchId: "b1" });
    await setAgentWorkStatus("agent-1", "b1", "on_duty");

    const result = await autoAssignLead({ consultationId: "consult-100", customerName: "이영희", branchId: "b1" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("invalid_state_transition");
    expect(mockConsultationStore.get("consult-100")?.assigneeId).toBeUndefined();
  });

  it("상담원이 inactive/resigned 상태이면 agent_inactive_or_transferred로 거부된다", async () => {
    mockUserStore.set("agent-1", { openId: "agent-1", role: "agent", status: "resigned", branchId: "b1" });
    mockUserStore.set("agent-2", { openId: "agent-2", role: "agent", status: "active", branchId: "b1" });
    mockConsultationStore.set("consult-100", { status: "new", branchId: "b1" });
    await setAgentWorkStatus("agent-1", "b1", "on_duty");
    await setAgentWorkStatus("agent-2", "b1", "off_duty");

    const result = await autoAssignLead({ consultationId: "consult-100", customerName: "이영희", branchId: "b1" });
    expect(result.assigned).toBe(false);
    expect(result.reason).toBe("agent_inactive_or_transferred");
    expect(mockConsultationStore.get("consult-100")?.assigneeId).toBeUndefined();
  });
});
