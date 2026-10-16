import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { sendPortalMessage } from "./db/portalMessages.js";
import { recordPortalEvent, portalEventDocId } from "./db/portalEvents.js";
import { portalMessagesRouter } from "./routers/portalMessages.js";

const mockNotification = vi.fn().mockResolvedValue(undefined);
vi.mock("./db.js", () => ({
  createOperatorNotification: (...args: any[]) => mockNotification(...args),
}));

const mockCrmLead: any = {
  id: "lead-1",
  customerName: "홍길동",
  branchId: "branch-1",
  assigneeId: "agent-1",
};

vi.mock("./db/crm.js", () => ({
  getConsultationRequestById: vi.fn(async (id: string) => ({
    ...mockCrmLead,
    id,
  })),
  getConsultationRequestByPortalToken: vi.fn(),
}));

const messagesStore = new Map<string, any>();
const activitiesStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "consultationRequests") {
        return {
          doc: (leadId: string) => ({
            get: async () => ({
              exists: true,
              id: leadId,
              data: () => ({ customerName: "홍길동", assigneeId: "agent-1" }),
            }),
            collection: (subCol: string) => {
              if (subCol === "messages") {
                return {
                  doc: (msgId: string) => ({
                    create: async (data: any) => {
                      if (messagesStore.has(msgId)) {
                        const err: any = new Error("Document already exists");
                        err.code = 6;
                        throw err;
                      }
                      messagesStore.set(msgId, { ...data });
                    },
                    get: async () => {
                      const data = messagesStore.get(msgId);
                      return {
                        exists: Boolean(data),
                        id: msgId,
                        data: () => data,
                      };
                    },
                    update: async (patch: any) => {
                      const data = messagesStore.get(msgId);
                      if (data) Object.assign(data, patch);
                    },
                  }),
                  add: async (data: any) => {
                    const id = `msg-auto-${messagesStore.size + 1}`;
                    messagesStore.set(id, { ...data });
                    return { id };
                  },
                };
              }
              throw new Error(`Unknown subcollection: ${subCol}`);
            },
          }),
        };
      }
      if (colName === "consultationActivities") {
        return {
          doc: (docId: string) => ({
            create: async (data: any) => {
              if (activitiesStore.has(docId)) {
                const err: any = new Error("Document already exists");
                err.code = 6;
                throw err;
              }
              activitiesStore.set(docId, { ...data });
            },
          }),
        };
      }
      throw new Error(`Unknown collection: ${colName}`);
    },
  },
}));

describe("IDM1 server portal messages and events idempotency", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    messagesStore.clear();
    activitiesStore.clear();
  });

  describe("sendPortalMessage 멱등성 및 알림 제어", () => {
    it("1. 같은 clientMessageId·같은 내용 재전송 → create 1회 성공 + 2회째 ALREADY_EXISTS → 기존 반환·알림 총 1회", async () => {
      const clientMessageId = "11111111-1111-4111-8111-111111111111";
      const payload = {
        sender: "customer" as const,
        senderName: "홍길동",
        text: "첫 상담 메시지입니다.",
      };

      const msg1 = await sendPortalMessage("lead-1", payload, clientMessageId);
      expect(msg1.id).toBe(clientMessageId);
      expect(mockNotification).toHaveBeenCalledTimes(1);

      const msg2 = await sendPortalMessage("lead-1", payload, clientMessageId);
      expect(msg2.id).toBe(clientMessageId);
      expect(msg2.text).toBe(payload.text);
      expect(mockNotification).toHaveBeenCalledTimes(1);
    });

    it("2. 같은 키·다른 text → CONFLICT 발생 및 추가 알림 0건", async () => {
      const clientMessageId = "22222222-2222-4222-8222-222222222222";
      await sendPortalMessage("lead-1", { sender: "customer", senderName: "홍길동", text: "원문" }, clientMessageId);
      expect(mockNotification).toHaveBeenCalledTimes(1);

      await expect(
        sendPortalMessage("lead-1", { sender: "customer", senderName: "홍길동", text: "변조된 원문" }, clientMessageId)
      ).rejects.toThrow(TRPCError);

      expect(mockNotification).toHaveBeenCalledTimes(1);
    });

    it("3. 같은 키·다른 senderName → CONFLICT 발생", async () => {
      const clientMessageId = "33333333-3333-4333-8333-333333333333";
      await sendPortalMessage("lead-1", { sender: "customer", senderName: "홍길동", text: "문의" }, clientMessageId);

      await expect(
        sendPortalMessage("lead-1", { sender: "customer", senderName: "변조된이름", text: "문의" }, clientMessageId)
      ).rejects.toThrow(TRPCError);
    });

    it("4. 첫 저장 뒤 알림 실패(notifiedAt 비어 있음) → 재전송 때 알림 1회 및 notifiedAt 기록", async () => {
      const clientMessageId = "44444444-4444-4444-8444-444444444444";
      messagesStore.set(clientMessageId, {
        consultationId: "lead-1",
        sender: "customer",
        senderName: "홍길동",
        text: "알림 누락 복구 테스트",
        read: false,
        notifiedAt: null,
      });

      const res = await sendPortalMessage(
        "lead-1",
        { sender: "customer", senderName: "홍길동", text: "알림 누락 복구 테스트" },
        clientMessageId
      );

      expect(res.id).toBe(clientMessageId);
      expect(mockNotification).toHaveBeenCalledTimes(1);
      const updated = messagesStore.get(clientMessageId);
      expect(updated.notifiedAt).toBeDefined();
    });

    it("5. 키 없음 → add 1회 호출", async () => {
      const res = await sendPortalMessage("lead-1", {
        sender: "agent",
        senderName: "상담원",
        text: "일반 메시지",
      });
      expect(res.id).toBe("msg-auto-1");
    });
  });

  describe("sendByConsultationId 관리자 사칭 방어", () => {
    it("6. sendByConsultationId 에 sender:customer 를 넣어도 저장된 sender 는 agent", async () => {
      const caller = portalMessagesRouter.createCaller({
        user: {
          id: "u-agent",
          role: "agent",
          openId: "agent-1",
          name: "담당플래너김",
          email: "agent@coway.test",
          branchId: "branch-1",
        },
        req: { ip: "127.0.0.1", headers: {} },
      } as any);

      const clientMessageId = "55555555-5555-4555-8555-555555555555";
      const res = await caller.sendByConsultationId({
        consultationId: "lead-1",
        sender: "customer" as any,
        senderName: "가짜고객이름",
        text: "관리자가 보낸 답변",
        clientMessageId,
      });

      expect(res.sender).toBe("agent");
      expect(res.senderName).toBe("담당플래너김");
      const stored = messagesStore.get(clientMessageId);
      expect(stored.sender).toBe("agent");
      expect(stored.senderName).toBe("담당플래너김");
    });
  });

  describe("recordPortalEvent 포털 열람 기록 멱등성", () => {
    it("7. 같은 시간대 두 번 → 같은 문서 ID·두 번째 무시", async () => {
      const now = new Date("2026-10-16T10:30:00.000Z");
      await recordPortalEvent("lead-1", "view_portal", "127.0.0.1", now);
      expect(activitiesStore.size).toBe(1);

      await recordPortalEvent("lead-1", "view_portal", "127.0.0.1", now);
      expect(activitiesStore.size).toBe(1);
    });

    it("8. KST 경계 — UTC 14:59 와 15:00 은 서로 다른 날짜·시 ID(...23 과 다음날 ...00)", () => {
      const t1 = new Date("2026-10-16T14:59:00.000Z");
      const docId1 = portalEventDocId("lead-1", "view_portal", t1);

      const t2 = new Date("2026-10-16T15:00:00.000Z");
      const docId2 = portalEventDocId("lead-1", "view_portal", t2);

      expect(docId1).toBe("lead-1_view_portal_2026101623");
      expect(docId2).toBe("lead-1_view_portal_2026101700");
    });

    it("9. quote_accepted ID 형식", () => {
      const docId = portalEventDocId("lead-999", "quote_accepted");
      expect(docId).toBe("lead-999_quote_accepted");
    });
  });
});
