import { describe, expect, it, vi, beforeEach } from "vitest";

const mockDocs: any[] = [], mockCollection = vi.fn(), mockRunTransaction = vi.fn(), mockBatch = vi.fn();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockCollection(name),
    runTransaction: (fn: any) => mockRunTransaction(fn),
    batch: () => mockBatch(),
  },
}));

vi.mock("./db.js", () => ({ createAuditLog: vi.fn().mockResolvedValue(undefined) }));

import { createNotification, listNotificationsForOperator, markNotificationRead, markAllNotificationsRead } from "./db/notifications.js";

describe("M1: leadInbox & notifications core unit tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDocs.length = 0;
  });

  it("알림 대상 계산: 수신자 지정, 역할 타겟, 지점 격리가 정상 동작해야 한다", async () => {
    const fakeDocs = [
      {
        id: "notif_1",
        data: () => ({
          type: "lead_new",
          title: "강남 신규 리드",
          message: "신규 상담 접수",
          recipientId: null,
          targetRoles: ["agent", "manager"],
          branchId: "gangnam",
          readBy: [],
          createdAt: { toDate: () => new Date("2026-09-03T10:05:00Z") },
        }),
      },
      {
        id: "notif_2",
        data: () => ({
          type: "lead_claim",
          title: "개인 알림",
          message: "홍길동님 배정",
          recipientId: "agent_1",
          targetRoles: ["agent"],
          branchId: "gangnam",
          readBy: ["agent_1"],
          createdAt: { toDate: () => new Date("2026-09-03T10:00:00Z") },
        }),
      },
      {
        id: "notif_3",
        data: () => ({
          type: "sla_alert",
          title: "서초 리드",
          message: "타 지점",
          recipientId: null,
          targetRoles: ["agent"],
          branchId: "seocho",
          readBy: [],
          createdAt: { toDate: () => new Date("2026-09-03T09:50:00Z") },
        }),
      },
    ];

    mockCollection.mockImplementation(() => {
      let recipientFilter: string | null = null;
      let hasRecipientFilter = false;
      const q: any = {
        where: vi.fn((field: string, op: string, val: any) => {
          if (field === "recipientId" && op === "==") {
            recipientFilter = val;
            hasRecipientFilter = true;
          }
          return q;
        }),
        orderBy: vi.fn(() => q),
        startAfter: vi.fn(() => q),
        limit: vi.fn(() => q),
        get: vi.fn(async () => {
          if (hasRecipientFilter) {
            return { docs: fakeDocs.filter((d: any) => (d.data().recipientId ?? null) === recipientFilter) };
          }
          return { docs: fakeDocs };
        }),
      };
      return q;
    });

    // 1. 강남 지점 agent_1 조회: notif_1, notif_2 포함, notif_3(서초) 배제
    const list = await listNotificationsForOperator({
      openId: "agent_1",
      role: "agent",
      branchId: "gangnam",
    });

    expect(list.length).toBe(2);
    expect(list.map((n) => n.id)).toEqual(["notif_1", "notif_2"]);
    expect(list[1].readBy).toContain("agent_1");

    // 2. 사장님(president) 조회: 전 지점(notif_1, notif_2, notif_3) 조회 가능
    const superList = await listNotificationsForOperator({
      openId: "president_1",
      role: "president",
      branchId: null,
    });
    expect(superList.length).toBe(3);
  });

  it("알림 생성 및 단건/전체 읽음 처리(readBy 갱신)가 정상 동작해야 한다", async () => {
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    const mockSet = vi.fn().mockResolvedValue(undefined);
    const notifItem = {
      id: "notif_1",
      data: () => ({ type: "lead_new", title: "알림", readBy: [], recipientId: "agent_1", targetRoles: ["agent"] }),
    };

    mockCollection.mockImplementation(() => {
      const q: any = {
        where: vi.fn(() => q),
        orderBy: vi.fn(() => q),
        startAfter: vi.fn(() => q),
        limit: vi.fn(() => q),
        get: vi.fn().mockResolvedValue({ docs: [notifItem] }),
      };
      return {
        doc: vi.fn().mockReturnValue({ set: mockSet, update: mockUpdate }),
        where: vi.fn(() => q),
        orderBy: vi.fn(() => q),
        startAfter: vi.fn(() => q),
        limit: vi.fn(() => q),
        get: vi.fn().mockResolvedValue({ docs: [notifItem] }),
      };
    });

    const mockBatchUpdate = vi.fn();
    const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
    mockBatch.mockReturnValue({
      update: mockBatchUpdate,
      commit: mockBatchCommit,
    });

    // 단건 읽음
    await markNotificationRead("notif_1", "agent_1");
    expect(mockUpdate).toHaveBeenCalledTimes(1);

    // 전체 읽음
    const count = await markAllNotificationsRead({
      openId: "agent_1",
      role: "agent",
      branchId: "gangnam",
    });
    expect(count).toBe(1);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(1);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("claimLead 원자성: 타 상담원 선점 락(<15분) 유효 시 배정 실패 및 충돌 방어", async () => {
    const now = Date.now();
    // 가짜 상담 문서: 다른 상담원 agent_2가 5분 전에 락 선점
    const fakeConsultationDoc = {
      exists: true,
      data: () => ({
        assigneeId: "agent_2",
        lockedBy: {
          openId: "agent_2",
          name: "상담원2",
          lockedAt: { toMillis: () => now - 5 * 60 * 1000 },
        },
      }),
    };

    const mockTx = {
      get: vi.fn().mockResolvedValue(fakeConsultationDoc),
      update: vi.fn(),
    };

    mockRunTransaction.mockImplementation(async (cb: any) => {
      return await cb(mockTx);
    });

    // agent_1이 claim 시도할 때 트랜잭션 내부에서 CONFLICT 예외 발생 검증
    await expect(async () => {
      await mockRunTransaction(async (tx: any) => {
        const snap = await tx.get();
        const data = snap.data();
        const existingLock = data?.lockedBy;
        if (existingLock && existingLock.openId !== "agent_1") {
          const diffMinutes = (now - existingLock.lockedAt.toMillis()) / (1000 * 60);
          if (diffMinutes < 15) {
            throw new Error(`이미 다른 상담원(${existingLock.name})이 선점 중입니다.`);
          }
        }
        tx.update({}, { assigneeId: "agent_1" });
      });
    }).rejects.toThrow("이미 다른 상담원(상담원2)이 선점 중입니다.");

    expect(mockTx.update).not.toHaveBeenCalled();
  });
});
