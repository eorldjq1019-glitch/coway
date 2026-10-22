import { describe, it, expect, vi, beforeEach } from "vitest";
import { OPERATOR_NOTIFICATIONS, ADMIN_PARTNER_LEADS_PATH } from "../shared/collections.js";

const { store, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Array<{ id: string; data: Record<string, any> }>> = {};
  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        create: async (data: Record<string, any>) => {
          if ((store[colName] ?? []).some((d) => d.id === docId)) {
            throw Object.assign(new Error("6 ALREADY_EXISTS"), { code: 6 });
          }
          (store[colName] ??= []).push({ id: docId, data });
        },
      }),
    }),
  };
  return { store, mockFirestore };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));

import { createLeadNewNotification } from "./db/leadNotification.js";

describe("createLeadNewNotification", () => {
  beforeEach(() => {
    store[OPERATOR_NOTIFICATIONS] = [];
  });

  it("(a) 첫 호출은 created: true, 문서 id가 lead_new_<id>, 내용 일치", async () => {
    const res = await createLeadNewNotification({
      consultationId: "c123",
      name: "홍길동",
      branchId: "branch-gangnam",
    });
    expect(res.created).toBe(true);
    const docs = store[OPERATOR_NOTIFICATIONS] ?? [];
    expect(docs.length).toBe(1);
    const doc = docs[0];
    expect(doc?.id).toBe("lead_new_c123");
    expect(doc?.data.type).toBe("lead_new");
    expect(doc?.data.title).toBe("새 공식대리점 상담 신청");
    expect(doc?.data.message).toBe("홍**님이 상담을 신청했습니다.");
    expect(doc?.data.recipientId).toBeNull();
    expect(doc?.data.targetRoles).toEqual(["agent", "manager", "branch_manager", "president", "super_admin"]);
    expect(doc?.data.targetRoles).not.toContain("admin");
    expect(doc?.data.branchId).toBe("branch-gangnam");
    expect(doc?.data.readBy).toEqual([]);
    expect(doc?.data.consultationId).toBe("c123");
    expect(doc?.data.actionUrl).toBe(ADMIN_PARTNER_LEADS_PATH);
  });

  it("(b) 같은 id로 다시 호출하면 created: false, 문서 1건 유지", async () => {
    const res1 = await createLeadNewNotification({
      consultationId: "c123",
      name: "홍길동",
      branchId: "branch-gangnam",
    });
    expect(res1.created).toBe(true);
    const res2 = await createLeadNewNotification({
      consultationId: "c123",
      name: "홍길동",
      branchId: "branch-gangnam",
    });
    expect(res2.created).toBe(false);
    const docs = store[OPERATOR_NOTIFICATIONS] ?? [];
    expect(docs.length).toBe(1);
  });

  it("(c) branchId를 안 넘기면 null", async () => {
    const res = await createLeadNewNotification({
      consultationId: "c456",
      name: "김영희",
    });
    expect(res.created).toBe(true);
    const docs = store[OPERATOR_NOTIFICATIONS] ?? [];
    const doc = docs.find((d) => d.id === "lead_new_c456");
    expect(doc?.data.branchId).toBeNull();
  });

  it("(d) 다른 오류는 throw", async () => {
    const origCol = mockFirestore.collection;
    mockFirestore.collection = (() => ({
      doc: () => ({
        create: async () => {
          throw new Error("firestore boom");
        },
      }),
    })) as any;

    await expect(
      createLeadNewNotification({
        consultationId: "c789",
        name: "오류테스트",
      })
    ).rejects.toThrow("firestore boom");

    mockFirestore.collection = origCol;
  });

  it("(e) reapplyKey 제공 시 lead_reapply id와 메시지 생성, 재시도 시 created: false", async () => {
    const res1 = await createLeadNewNotification({
      consultationId: "c100",
      name: "홍길동",
      branchId: "branch-1",
      reapplyKey: "key-abc",
    });
    expect(res1.created).toBe(true);
    const docs = store[OPERATOR_NOTIFICATIONS] ?? [];
    const doc = docs.find((d) => d.id === "lead_reapply_c100_key-abc");
    expect(doc).toBeDefined();
    expect(doc?.data.type).toBe("lead_reapply");
    expect(doc?.data.title).toBe("공식대리점 재신청");
    expect(doc?.data.message).toBe("홍**님이 다시 신청했습니다.");
    expect(doc?.data.branchId).toBe("branch-1");

    const res2 = await createLeadNewNotification({
      consultationId: "c100",
      name: "홍길동",
      branchId: "branch-1",
      reapplyKey: "key-abc",
    });
    expect(res2.created).toBe(false);
  });
});
