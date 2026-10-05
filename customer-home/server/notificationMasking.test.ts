import { describe, expect, it, vi, beforeEach } from "vitest";
import { createSlaAlertNotification } from "./db/notifications.js";
import { firestore } from "./_core/firestore.js";
import { OPERATOR_NOTIFICATIONS } from "../shared/collections.js";
import { sendPortalMessage } from "./db/portalMessages.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: { collection: vi.fn(), runTransaction: vi.fn(), batch: vi.fn(), doc: vi.fn() },
  hasCredentials: false,
}));

describe("SEC1: Notification Masking Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("(1) notifications.createSlaAlertNotification: 알림 메시지에 원문 이름이 없고 마스킹된 이름이 포함된다", async () => {
    let savedNotification: any = null;

    vi.spyOn(firestore, "collection").mockReturnValue({
      doc: () => ({
        id: "notif-sla-1",
        set: vi.fn(async (data: any) => {
          savedNotification = data;
        }),
      }),
    } as any);

    await createSlaAlertNotification("c-sla-123", "홍길동", "branch-1");

    expect(savedNotification).not.toBeNull();
    expect(savedNotification.message).not.toContain("홍길동");
    expect(savedNotification.message).toContain("홍**");
    expect(savedNotification.message).toContain("고객님의 상담 요청이 4시간 동안 응대되지 않았습니다");
  });

  it("(2) portalMessages.sendPortalMessage: 고객 문의 알림 제목에 원문 이름이 없고 마스킹된 이름이 포함된다", async () => {
    let savedNotification: any = null;

    const mockConsultationDoc = {
      exists: true,
      data: () => ({
        customerName: "남궁민수",
        assigneeId: "agent-1",
      }),
    };

    vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
      if (colName === OPERATOR_NOTIFICATIONS) {
        return {
          add: vi.fn(async (data: any) => {
            savedNotification = data;
            return { id: "notif-portal-1" };
          }),
        } as any;
      }
      // consultationRequests doc or messages subcollection
      return {
        doc: (_id: string) => ({
          get: async () => mockConsultationDoc,
          collection: () => ({
            add: vi.fn(async () => ({ id: "msg-1" })),
          }),
        }),
      } as any;
    });

    await sendPortalMessage("c-portal-1", {
      sender: "customer",
      senderName: "남궁민수",
      text: "정수기 필터 교체 주기 문의드립니다.",
    });

    expect(savedNotification).not.toBeNull();
    expect(savedNotification.title).not.toContain("남궁민수");
    expect(savedNotification.title).toContain("남***");
    expect(savedNotification.title).toBe("[포털 질문] 남***님의 새 문의");
  });
});
