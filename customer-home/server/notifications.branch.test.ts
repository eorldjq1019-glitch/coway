import { describe, it, expect, vi, beforeEach } from "vitest";

const mockNotificationSet = vi.fn();

const mockDocs = [
  {
    id: "notif-default-gangnam",
    data: () => ({
      type: "system",
      title: "강남 기본 알림",
      message: "강남지점 대상 공지",
      targetRoles: ["agent", "manager", "branch_manager", "president", "super_admin"],
      branchId: "gangnam",
      readBy: [],
      createdAt: { toDate: () => new Date("2026-10-01") },
    }),
  },
  {
    id: "notif-direct-gangnam",
    data: () => ({
      type: "lead_claim",
      title: "본인 직접 알림",
      message: "지점 없는 상담원에게 직접 배정된 알림",
      recipientId: "agent-nobranch-id",
      targetRoles: ["agent"],
      branchId: "gangnam",
      readBy: [],
      createdAt: { toDate: () => new Date("2026-10-02") },
    }),
  },
  {
    id: "notif-busan",
    data: () => ({
      type: "system",
      title: "부산 기본 알림",
      message: "부산지점 공지",
      targetRoles: ["agent", "manager", "branch_manager", "president", "super_admin"],
      branchId: "busan",
      readBy: [],
      createdAt: { toDate: () => new Date("2026-10-03") },
    }),
  },
  {
    id: "notif-self-nobranch",
    data: () => ({
      type: "system",
      title: "본인 일반 알림",
      message: "본인 지정 알림",
      recipientId: "user-target-id",
      targetRoles: [],
      branchId: null,
      readBy: [],
      createdAt: { toDate: () => new Date("2026-10-04") },
    }),
  },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "operatorNotifications") {
        let hasRecipientFilter = false;
        let recipientFilter: any = null;
        const q: any = {
          where: vi.fn((field: string, op: string, val: any) => {
            if (field === "recipientId" && op === "==") {
              hasRecipientFilter = true;
              recipientFilter = val;
            }
            return q;
          }),
          orderBy: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          get: vi.fn(async () => {
            if (hasRecipientFilter) {
              return { docs: mockDocs.filter((d) => (d.data().recipientId ?? null) === recipientFilter) };
            }
            return { docs: mockDocs };
          }),
          doc: vi.fn(() => ({
            set: mockNotificationSet,
          })),
        };
        return q;
      }
      if (colName === "systemConfigs") {
        return {
          doc: vi.fn(() => ({
            get: vi.fn().mockResolvedValue({
              exists: true,
              data: () => ({ enabled: true, mode: "roundRobin", onlyOnDuty: false }),
            }),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({
          get: vi.fn().mockResolvedValue({ exists: false }),
          set: vi.fn(),
        })),
        where: vi.fn().mockReturnThis(),
        get: vi.fn().mockResolvedValue({ docs: [] }),
      };
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue("audit-1"),
  listUsers: vi.fn().mockResolvedValue([]),
}));

import { listNotificationsForOperator } from "./db/notifications.js";
import * as notifModule from "./db/notifications.js";
import { autoAssignLead } from "./db/autoAssign.js";

describe("notifications.branch (FX-D1)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(a) 기본 targetRoles 알림을 branch_manager 가 봄", async () => {
    const list = await listNotificationsForOperator({
      openId: "bm-gangnam-1",
      role: "branch_manager",
      branchId: "gangnam",
    });

    const notif = list.find((n) => n.id === "notif-default-gangnam");
    expect(notif).toBeDefined();
    expect(notif?.title).toBe("강남 기본 알림");
  });

  it("(b) 지점 없는 agent 는 branchId 'gangnam' 알림을 못 봄", async () => {
    const list = await listNotificationsForOperator({
      openId: "agent-nobranch-other",
      role: "agent",
      branchId: null,
    });

    const notif = list.find((n) => n.id === "notif-default-gangnam");
    expect(notif).toBeUndefined();
  });

  it("(c) recipientId 본인 알림은 봄", async () => {
    const list = await listNotificationsForOperator({
      openId: "user-target-id",
      role: "agent",
      branchId: null,
    });

    const notif = list.find((n) => n.id === "notif-self-nobranch");
    expect(notif).toBeDefined();
  });

  it("(d) president 는 전부 봄", async () => {
    const list = await listNotificationsForOperator({
      openId: "pres-1",
      role: "president",
      branchId: null,
    });

    expect(list.length).toBe(mockDocs.length);
    expect(list.some((n) => n.id === "notif-default-gangnam")).toBe(true);
    expect(list.some((n) => n.id === "notif-busan")).toBe(true);
  });

  it("(e) branchId 'gangnam' 이 붙은 본인 직접 알림을 지점 없는 agent 가 봄", async () => {
    const list = await listNotificationsForOperator({
      openId: "agent-nobranch-id",
      role: "agent",
      branchId: null,
    });

    const notif = list.find((n) => n.id === "notif-direct-gangnam");
    expect(notif).toBeDefined();
    expect(notif?.recipientId).toBe("agent-nobranch-id");
    expect(notif?.branchId).toBe("gangnam");
  });

  it("(f) autoAssign 이 createNotification 에 넘긴 targetRoles 에 'branch_manager' 포함", async () => {
    const createNotifSpy = vi.spyOn(notifModule, "createNotification");

    await autoAssignLead({
      consultationId: "consult-test-1",
      customerName: "홍길동",
      branchId: "gangnam",
    });

    expect(createNotifSpy).toHaveBeenCalled();
    const calls = createNotifSpy.mock.calls;
    const unassignedCall = calls.find((c) => c[0].title === "상담 자동 배정 대기");
    expect(unassignedCall).toBeDefined();
    expect(unassignedCall![0].targetRoles).toContain("branch_manager");
  });
});
