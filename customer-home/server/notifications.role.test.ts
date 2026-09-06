import { describe, it, expect, vi } from "vitest";
import { listNotificationsForOperator } from "./db/notifications.js";

const mockDocs = [
  {
    id: "notif-legacy-dev",
    data: () => ({
      type: "sla_alert",
      title: "레거시 개발자 알림",
      message: "과거 developer 역할로 발송된 시스템 알림",
      targetRoles: ["developer"],
      branchId: null,
      readBy: [],
      createdAt: { toDate: () => new Date("2026-09-01") },
    }),
  },
  {
    id: "notif-agent-only",
    data: () => ({
      type: "system",
      title: "상담원 전용 알림",
      message: "상담원 전용 공지",
      targetRoles: ["agent"],
      branchId: null,
      readBy: [],
      createdAt: { toDate: () => new Date("2026-09-02") },
    }),
  },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(() => ({
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue({ docs: mockDocs }),
    })),
  },
}));

describe("HOTFIX9-D0: notifications legacy developer role compatibility", () => {
  it("targetRoles: ['developer'] 문서가 super_admin 사용자 목록에 나온다", async () => {
    const list = await listNotificationsForOperator({
      openId: "super-user-1",
      role: "super_admin",
      branchId: null,
    });

    const devNotif = list.find((n) => n.id === "notif-legacy-dev");
    expect(devNotif).toBeDefined();
    expect(devNotif?.title).toBe("레거시 개발자 알림");
  });

  it("targetRoles: ['developer'] 문서는 agent 권한 사용자 목록에 나오지 않는다", async () => {
    const list = await listNotificationsForOperator({
      openId: "agent-user-1",
      role: "agent",
      branchId: null,
    });

    const devNotif = list.find((n) => n.id === "notif-legacy-dev");
    expect(devNotif).toBeUndefined();
    const agentNotif = list.find((n) => n.id === "notif-agent-only");
    expect(agentNotif).toBeDefined();
  });
});
