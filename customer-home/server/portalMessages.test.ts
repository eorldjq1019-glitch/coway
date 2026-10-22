import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  sendPortalMessage,
  listPortalMessages,
  markPortalMessagesAsRead,
} from "./db/portalMessages.js";
import { firestore } from "./_core/firestore.js";

const mockNotification = vi.fn().mockResolvedValue(undefined);
vi.mock("./db.js", () => ({
  createOperatorNotification: (...args: any[]) => mockNotification(...args),
}));

describe("M25: 포털 비동기 메시지(문답) 테스트 (portalMessages.test.ts)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 메시지 길이 제한: 1,000자 초과 메시지는 작성할 수 없다", async () => {
    const longText = "a".repeat(1001);
    await expect(
      sendPortalMessage("lead-1", {
        sender: "customer",
        senderName: "홍길동",
        text: longText,
      })
    ).rejects.toThrow("최대 1,000자");
  });

  it("2. 빈 메시지 거부: 공백만 있는 메시지는 작성할 수 없다", async () => {
    await expect(
      sendPortalMessage("lead-1", {
        sender: "customer",
        senderName: "홍길동",
        text: "   ",
      })
    ).rejects.toThrow("메시지 내용");
  });

  it("3. 고객 질문 시 알림 발송: 고객이 질문을 남기면 담당자에게 M1 알림이 생성된다", async () => {
    const mockAdd = vi.fn().mockResolvedValue({ id: "msg-1" });
    const mockDoc = {
      exists: true,
      data: () => ({ customerName: "박영수", assigneeId: "agent-123" }),
      collection: () => ({
        add: mockAdd,
      }),
    };

    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        get: async () => mockDoc,
        collection: () => ({
          add: mockAdd,
        }),
      }),
    } as any);

    const msg = await sendPortalMessage("lead-123", {
      sender: "customer",
      senderName: "박영수",
      text: "설치 기사님 방문 시간 조정 가능한가요?",
    });

    expect(msg.id).toBe("msg-1");
    expect(msg.read).toBe(false);
    expect(mockNotification).toHaveBeenCalledWith(
      expect.objectContaining({
        recipientId: "agent-123",
        type: "new_consultation",
        entityId: "lead-123",
      })
    );

    spyCol.mockRestore();
  });

  it("4. 읽음 처리: 상대방이 보낸 미확인 메시지를 일괄 읽음(read: true)으로 갱신한다", async () => {
    const mockBatchUpdate = vi.fn();
    const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(firestore, "batch").mockReturnValue({
      update: mockBatchUpdate,
      commit: mockBatchCommit,
    } as any);

    const mockUnreadDocs = [
      { id: "m1", ref: { id: "m1" } },
      { id: "m2", ref: { id: "m2" } },
    ];

    const spyCol = vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        collection: () => ({
          where: () => ({
            where: () => ({
              get: async () => ({
                empty: false,
                size: 2,
                docs: mockUnreadDocs,
              }),
            }),
          }),
        }),
      }),
    } as any);

    const res = await markPortalMessagesAsRead("lead-123", "agent");
    expect(res.markedCount).toBe(2);
    expect(mockBatchUpdate).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);

    spyCol.mockRestore();
  });
});


describe("PL-W1A-5: portalMessages rate limiting", () => {
  it("portalMessages.list 61회째 429", async () => {
    const crm = await import("./db/crm.js");
    vi.spyOn(crm, "getConsultationRequestByPortalToken").mockResolvedValue(null);

    const { portalMessagesRouter } = await import("./routers/portalMessages.js");
    const caller = portalMessagesRouter.createCaller({
      user: null,
      req: { ip: "192.168.10.99", protocol: "https", headers: {} },
      res: { clearCookie: () => {} },
    } as any);

    for (let i = 1; i <= 60; i++) {
      try {
        await caller.list({ portalToken: "non-existent-token-for-test-32b" });
      } catch (err: any) {
        if (err?.code === "TOO_MANY_REQUESTS") throw err;
      }
    }

    await expect(
      caller.list({ portalToken: "non-existent-token-for-test-32b" })
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
  });
});
