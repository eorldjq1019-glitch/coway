import { describe, it, expect, vi, beforeEach } from "vitest";

const mockDocs: any[] = [];
let lastQuery: {
  whereCalls: any[][];
  orderByCalls: any[][];
  limitCalls: number[];
} = {
  whereCalls: [],
  orderByCalls: [],
  limitCalls: [],
};

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      const q: any = {
        where: vi.fn((field: string, op: string, val: any) => {
          lastQuery.whereCalls.push([field, op, val]);
          return q;
        }),
        orderBy: vi.fn((field: string, dir?: string) => {
          lastQuery.orderByCalls.push([field, dir]);
          return q;
        }),
        limit: vi.fn((n: number) => {
          lastQuery.limitCalls.push(n);
          return q;
        }),
        get: vi.fn(async () => {
          let docs = [...mockDocs];
          for (const [field, op, val] of lastQuery.whereCalls) {
            if (op === "==") {
              docs = docs.filter((d) => d.data()[field] === val);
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

describe("TRF2: notifications.recipient — 내 알림 조회 및 100건 밀림 버그 해결", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs.length = 0;
    lastQuery = {
      whereCalls: [],
      orderByCalls: [],
      limitCalls: [],
    };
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

    // 쿼리가 recipientId == "agent-me" 로 들어갔는지 검증
    expect(lastQuery.whereCalls).toEqual([["recipientId", "==", "agent-me"]]);
    expect(lastQuery.limitCalls).toEqual([50]);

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
    expect(lastQuery.whereCalls).toHaveLength(0);
    expect(lastQuery.limitCalls).toEqual([50]);
    expect(presList.length).toBe(2);

    lastQuery = { whereCalls: [], orderByCalls: [], limitCalls: [] };

    const superList = await listNotificationsForOperator({
      openId: "super-1",
      role: "super_admin",
      branchId: null,
    });
    expect(lastQuery.whereCalls).toHaveLength(0);
    expect(lastQuery.limitCalls).toEqual([50]);
    expect(superList.length).toBe(2);
  });
});
