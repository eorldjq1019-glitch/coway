import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDocs: any[] = [];
let capturedQueries: Array<{
  whereCalls: any[][];
  orderByCalls: any[][];
  limitCalls: number[];
}> = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      const qRecord = {
        whereCalls: [] as any[][],
        orderByCalls: [] as any[][],
        limitCalls: [] as number[],
      };
      capturedQueries.push(qRecord);

      const q: any = {
        where: vi.fn((field: string, op: string, val: any) => {
          qRecord.whereCalls.push([field, op, val]);
          return q;
        }),
        orderBy: vi.fn((field: string, dir?: string) => {
          qRecord.orderByCalls.push([field, dir]);
          return q;
        }),
        limit: vi.fn((n: number) => {
          qRecord.limitCalls.push(n);
          return q;
        }),
        get: vi.fn(async () => {
          let docs = [...mockDocs];
          for (const [field, op, val] of qRecord.whereCalls) {
            if (op === "==") {
              docs = docs.filter((d) => (d.data()[field] ?? null) === val);
            }
          }
          return { docs };
        }),
      };
      return q;
    }),
  },
}));

import { listNotificationsForOperator } from "./db/notifications.js";

describe("TRF2: notifications.recipient — 내 알림 조회 및 방송형 알림 복구", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs.length = 0;
    capturedQueries = [];
  });

  it("1. 일반 직원은 recipientId 쿼리로 본인 알림만 조회하며, 남의 알림 100건 뒤에 있어도 내 알림이 정상 조회된다", async () => {
    // 내 알림 (과거)
    const myNotif = {
      id: "my-notif-1",
      data: () => ({
        type: "lead_claim",
        title: "내 배정 알림",
        message: "신규 배정건",
        recipientId: "agent-me",
        branchId: "gangnam",
        readBy: [],
        createdAt: { toDate: () => new Date("2026-10-18T00:00:00Z") },
      }),
    };

    // 다른 직원들의 알림 100건 (최신)
    const otherNotifs = Array.from({ length: 100 }, (_, i) => ({
      id: `other-notif-${i}`,
      data: () => ({
        type: "lead_claim",
        title: `타인 알림 ${i}`,
        message: "타인 배정건",
        recipientId: `agent-other-${i}`,
        branchId: "gangnam",
        readBy: [],
        createdAt: { toDate: () => new Date(`2026-10-18T01:00:${String(i % 60).padStart(2, "0")}Z`) },
      }),
    }));

    mockDocs.push(...otherNotifs, myNotif);

    const list = await listNotificationsForOperator({
      openId: "agent-me",
      role: "agent",
      branchId: "gangnam",
    });

    // 쿼리가 recipientId == "agent-me" (limit 50) 및 recipientId == null (limit 100) 2개로 실행됨
    expect(capturedQueries.some((q) => q.whereCalls.some(([f, op, v]) => f === "recipientId" && op === "==" && v === "agent-me"))).toBe(true);
    expect(capturedQueries.some((q) => q.whereCalls.some(([f, op, v]) => f === "recipientId" && op === "==" && v === null))).toBe(true);

    // 100건의 타인 알림에 밀리지 않고 내 알림이 조회됨
    expect(list.length).toBe(1);
    expect(list[0].id).toBe("my-notif-1");
    expect(list[0].title).toBe("내 배정 알림");
  });

  it("2. 대표(president) 및 최고관리자(super_admin)는 전체 알림 최신 50건을 조회한다", async () => {
    mockDocs.push(
      {
        id: "notif-1",
        data: () => ({
          type: "system",
          title: "시스템 공지",
          recipientId: null,
          branchId: null,
          readBy: [],
          createdAt: { toDate: () => new Date("2026-10-18T10:00:00Z") },
        }),
      },
      {
        id: "notif-2",
        data: () => ({
          type: "lead_new",
          title: "강남 신규 리드",
          recipientId: "agent-1",
          branchId: "gangnam",
          readBy: [],
          createdAt: { toDate: () => new Date("2026-10-18T10:05:00Z") },
        }),
      }
    );

    const presList = await listNotificationsForOperator({
      openId: "pres-1",
      role: "president",
      branchId: null,
    });

    // where 없이 전체 쿼리, limit 50
    expect(capturedQueries[0].whereCalls).toHaveLength(0);
    expect(capturedQueries[0].limitCalls).toEqual([50]);
    expect(presList.length).toBe(2);

    capturedQueries = [];

    const superList = await listNotificationsForOperator({
      openId: "super-1",
      role: "super_admin",
      branchId: null,
    });
    expect(capturedQueries[0].whereCalls).toHaveLength(0);
    expect(capturedQueries[0].limitCalls).toEqual([50]);
    expect(superList.length).toBe(2);
  });

  it("3. 지점장에게 SLA 방송 알림이 보이고, 다른 지점 SLA 방송은 안 보인다", async () => {
    mockDocs.push(
      {
        id: "sla-notif-gangnam",
        data: () => ({
          type: "sla_alert",
          title: "강남 SLA 4시간 초과",
          message: "강남 지점 상담 긴급 경보",
          recipientId: null,
          targetRoles: ["manager", "branch_manager", "president", "super_admin"],
          branchId: "gangnam",
          readBy: [],
          createdAt: { toDate: () => new Date("2026-10-18T11:00:00Z") },
        }),
      },
      {
        id: "sla-notif-busan",
        data: () => ({
          type: "sla_alert",
          title: "부산 SLA 4시간 초과",
          message: "부산 지점 상담 긴급 경보",
          recipientId: null,
          targetRoles: ["manager", "branch_manager", "president", "super_admin"],
          branchId: "busan",
          readBy: [],
          createdAt: { toDate: () => new Date("2026-10-18T11:05:00Z") },
        }),
      }
    );

    const list = await listNotificationsForOperator({
      openId: "bm-gangnam-1",
      role: "branch_manager",
      branchId: "gangnam",
    });

    expect(list.some((n) => n.id === "sla-notif-gangnam")).toBe(true);
    expect(list.some((n) => n.id === "sla-notif-busan")).toBe(false);
  });
});
