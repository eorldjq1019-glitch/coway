import { describe, it, expect, vi, beforeEach } from "vitest";
import { setAgentWorkStatus } from "./db/attendance.js";
import { autoAssignLead } from "./db/autoAssign.js";
import { ymdKst } from "../shared/kst.js";

const mockAttendanceStore = new Map<string, any>();
const mockConsultationStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "agentAttendances") {
          return {
            doc: vi.fn((docId: string) => ({
              get: vi.fn(async () => ({
                exists: mockAttendanceStore.has(docId),
                data: () => mockAttendanceStore.get(docId),
              })),
              set: vi.fn(async (data: any) => {
                mockAttendanceStore.set(docId, data);
              }),
              update: vi.fn(async (data: any) => {
                const current = mockAttendanceStore.get(docId) ?? {};
                mockAttendanceStore.set(docId, { ...current, ...data });
              }),
            })),
            where: vi.fn((field: string, op: string, val: any) => ({
              get: vi.fn(async () => {
                const matched: any[] = [];
                for (const [id, data] of mockAttendanceStore.entries()) {
                  if (data[field] === val) {
                    matched.push({ id, data: () => data });
                  }
                }
                return { empty: matched.length === 0, docs: matched };
              }),
              where: vi.fn(() => ({
                limit: vi.fn(() => ({
                  get: vi.fn(async () => {
                    const matched: any[] = [];
                    for (const [id, data] of mockAttendanceStore.entries()) {
                      if (data[field] === val) {
                        matched.push({ id, data: () => data });
                      }
                    }
                    return { empty: matched.length === 0, docs: matched };
                  }),
                })),
              })),
              limit: vi.fn(() => ({
                get: vi.fn(async () => {
                  const matched: any[] = [];
                  for (const [id, data] of mockAttendanceStore.entries()) {
                    if (data[field] === val) {
                      matched.push({ id, data: () => data });
                    }
                  }
                  return { empty: matched.length === 0, docs: matched };
                }),
              })),
            })),
          };
        }
        if (colName === "consultationRequests") {
          return {
            doc: vi.fn((docId: string) => ({
              update: vi.fn(async (data: any) => {
                const current = mockConsultationStore.get(docId) ?? {};
                mockConsultationStore.set(docId, { ...current, ...data });
              }),
            })),
            where: vi.fn(() => ({
              where: vi.fn(() => ({
                get: vi.fn(async () => ({ size: 0, docs: [] })),
              })),
            })),
          };
        }
        if (colName === "systemConfigs") {
          return {
            doc: vi.fn(() => ({
              get: vi.fn(async () => ({
                exists: true,
                data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: true }),
              })),
            })),
          };
        }
        if (colName === "users") {
          return {
            where: vi.fn(() => ({
              limit: vi.fn(() => ({
                get: vi.fn(async () => ({ empty: true, docs: [] })),
              })),
            })),
          };
        }
        return {
          doc: vi.fn(() => ({
            get: vi.fn(async () => ({ exists: false, data: () => null })),
            set: vi.fn(async () => {}),
            update: vi.fn(async () => {}),
          })),
        };
      }),
    },
  };
});

vi.mock("./db.js", () => ({
  listUsers: vi.fn(async () => [
    { openId: "agent-1", name: "홍길동", role: "agent", status: "active", branchId: "b1" },
    { openId: "agent-2", name: "김철수", role: "agent", status: "active", branchId: "b1" },
  ]),
  createAuditLog: vi.fn(async () => {}),
  createConsultationActivity: vi.fn(async () => {}),
}));

vi.mock("./db/notifications.js", () => ({
  createNotification: vi.fn(async () => {}),
}));

vi.mock("./db/admin.users.js", () => ({
  upsertUser: vi.fn(async () => {}),
}));

describe("M35c: attendance & autoAssign onlyOnDuty candidate integration", () => {
  beforeEach(() => {
    mockAttendanceStore.clear();
    mockConsultationStore.clear();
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
    // agent-1만 출근 상태로 설정
    await setAgentWorkStatus("agent-1", "b1", "on_duty");
    // agent-2는 퇴근 상태로 설정
    await setAgentWorkStatus("agent-2", "b1", "off_duty");

    const result = await autoAssignLead({
      consultationId: "consult-100",
      customerName: "이영희",
      branchId: "b1",
    });

    expect(result.assigned).toBe(true);
    expect(result.assigneeId).toBe("agent-1");
    expect(mockConsultationStore.get("consult-100")?.assigneeId).toBe("agent-1");
  });

  it("출근한 상담원이 한 명도 없으면 배정 대기 상태를 반환한다", async () => {
    // 아무도 출근하지 않음
    const result = await autoAssignLead({
      consultationId: "consult-200",
      customerName: "박민수",
      branchId: "b1",
    });

    expect(result.assigned).toBe(false);
    expect(result.assigneeId).toBeNull();
    expect(result.reason).toBe("no_agent_available");
  });
});
