import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const store = new Map<string, any>();
let activeTxLog: { type: string; path: string; data?: any }[] = [];
let txInstances: MockTx[] = [];

function makeDocRef(path: string): any {
  const parts = path.split("/");
  const id = parts[parts.length - 1];
  return {
    id,
    path,
    collection: (sub: string) => makeColRef(`${path}/${sub}`),
    get: vi.fn(async () => ({
      exists: store.has(path),
      id,
      data: () => store.get(path),
    })),
    set: vi.fn(async (data: any, opts?: any) => {
      const existing = opts?.merge ? store.get(path) || {} : {};
      store.set(path, { ...existing, ...data });
    }),
    update: vi.fn(async (data: any) => {
      const existing = store.get(path) || {};
      const updated = { ...existing };
      for (const k of Object.keys(data)) {
        if (data[k] && (data[k].isDelete || data[k].constructor?.name === "DeleteTransform")) {
          delete updated[k];
        } else {
          updated[k] = data[k];
        }
      }
      store.set(path, updated);
    }),
    create: vi.fn(async (data: any) => {
      if (store.has(path)) {
        const err: any = new Error("Document already exists");
        err.code = 6;
        throw err;
      }
      store.set(path, data);
    }),
  };
}

function makeColRef(path: string): any {
  return {
    path,
    doc: (id?: string) => makeDocRef(id ? `${path}/${id}` : `${path}/gen-${crypto.randomUUID()}`),
    add: vi.fn(async (data: any) => {
      const id = crypto.randomUUID();
      const docPath = `${path}/${id}`;
      store.set(docPath, data);
      return makeDocRef(docPath);
    }),
  };
}

class MockTx {
  writes: { op: string; path: string; data?: any; opts?: any }[] = [];
  async get(ref: any) {
    activeTxLog.push({ type: "get", path: ref.path });
    const exists = store.has(ref.path);
    return {
      exists,
      id: ref.id,
      data: () => store.get(ref.path),
    };
  }
  create(ref: any, data: any) {
    activeTxLog.push({ type: "create", path: ref.path, data });
    this.writes.push({ op: "create", path: ref.path, data });
    if (store.has(ref.path)) {
      const err: any = new Error("Document already exists in tx");
      err.code = 6;
      throw err;
    }
  }
  set(ref: any, data: any, opts?: any) {
    activeTxLog.push({ type: "set", path: ref.path, data });
    this.writes.push({ op: "set", path: ref.path, data, opts });
  }
  update(ref: any, data: any) {
    activeTxLog.push({ type: "update", path: ref.path, data });
    this.writes.push({ op: "update", path: ref.path, data });
  }
}

const mockPortalTokens: Record<string, any> = {};
const mockPurgeLeadImmediately = vi.fn().mockImplementation(async (id: string) => {
  const path = `consultationRequests/${id}`;
  const existing = store.get(path) || {};
  const updated = { ...existing, isPurged: true, relatedPurgedAt: new Date() };
  delete updated.purgeIncomplete;
  store.set(path, updated);
  return { success: true };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => makeColRef(name),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = new MockTx();
      txInstances.push(tx);
      const res = await cb(tx);
      for (const w of tx.writes) {
        if (w.op === "create") {
          store.set(w.path, w.data);
        } else if (w.op === "set") {
          const existing = w.opts?.merge ? store.get(w.path) || {} : {};
          store.set(w.path, { ...existing, ...w.data });
        } else if (w.op === "update") {
          const existing = store.get(w.path) || {};
          const updated = { ...existing };
          for (const k of Object.keys(w.data)) {
            if (w.data[k] && (w.data[k].isDelete || w.data[k].constructor?.name === "DeleteTransform")) {
              delete updated[k];
            } else {
              updated[k] = w.data[k];
            }
          }
          store.set(w.path, updated);
        }
      }
      return res;
    },
  },
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn().mockResolvedValue(undefined),  assertLeadAccess: vi.fn(),}));

vi.mock("./db/crm.js", async (orig) => ({
  ...(await orig<any>()),
  getConsultationRequestByPortalToken: vi.fn(async (token: string) => mockPortalTokens[token] ?? null),
}));

vi.mock("./db/retention.js", () => ({
  purgeLeadImmediately: (...args: any[]) => mockPurgeLeadImmediately(...args),
}));

import {
  requestConsultationCancel,
  requestConsultationDeletion,
  processConsultationCancel,
  processConsultationDeletion,
} from "./db/consultations.js";
import { runUpdateConsultationRequest } from "./procedures/updateConsultationRequest.js";
import { addTimelineActivity } from "./db/timeline.js";
import { scheduleLeadCallback } from "./db/timelineCallback.js";

describe("IDM2B — 상담 상태 변경 중복 가드 및 멱등성 감사", () => {
  beforeEach(() => {
    store.clear();
    activeTxLog = [];
    txInstances = [];
    for (const k of Object.keys(mockPortalTokens)) delete mockPortalTokens[k];
    mockPurgeLeadImmediately.mockClear();
  });

  describe("1. 고객 취소 요청 멱등성", () => {
    it("취소 요청 두 번 → 쓰기·활동·감사 각 1회, 두 번째는 alreadyDone, 두 쓰기가 같은 tx", async () => {
      const docId = "c-cancel-1";
      const token = "token-cancel-1";
      store.set(`consultationRequests/${docId}`, { id: docId, status: "new" });
      mockPortalTokens[token] = { id: docId, status: "new" };

      // First call
      const res1 = await requestConsultationCancel(token, "단순 변심");
      expect(res1.success).toBe(true);
      expect(res1.status).toBe("cancel_requested");
      expect(res1.alreadyDone).toBeUndefined();
      expect(txInstances.length).toBe(1);
      expect(txInstances[0].writes.length).toBe(3); // doc update, activity set, audit create in same tx!

      // Check writes in store
      expect(store.get(`consultationRequests/${docId}`).status).toBe("cancel_requested");
      expect(store.has(`consultationActivities/${docId}_cancel_requested`)).toBe(true);
      expect(store.has(`auditLogs/${docId}_cancel_requested`)).toBe(true);

      // Second call (duplicate)
      const res2 = await requestConsultationCancel(token, "단순 변심");
      expect(res2.success).toBe(true);
      expect(res2.status).toBe("cancel_requested");
      expect(res2.alreadyDone).toBe(true);
      expect(txInstances.length).toBe(2);
      expect(txInstances[1].writes.length).toBe(0); // 0 writes!
    });
  });

  describe("2. 고객 삭제 요청 멱등성", () => {
    it("삭제 요청 두 번 → deletionDueAt 첫 값 유지 (매번 미루지 않음), 두 번째는 alreadyDone", async () => {
      const docId = "c-del-1";
      const token = "token-del-1";
      store.set(`consultationRequests/${docId}`, { id: docId, status: "new" });
      mockPortalTokens[token] = { id: docId, status: "new" };

      const res1 = await requestConsultationDeletion(token, "개인정보 삭제 요청");
      expect(res1.success).toBe(true);
      expect(res1.alreadyDone).toBeUndefined();
      const firstDueAtTime = res1.deletionDueAt.getTime();
      expect(txInstances.length).toBe(1);
      expect(txInstances[0].writes.length).toBe(3);

      // Second call
      const res2 = await requestConsultationDeletion(token, "개인정보 삭제 요청");
      expect(res2.success).toBe(true);
      expect(res2.alreadyDone).toBe(true);
      expect(res2.deletionDueAt.getTime()).toBe(firstDueAtTime); // did not postpone!
      expect(txInstances.length).toBe(2);
      expect(txInstances[1].writes.length).toBe(0); // 0 writes!
    });
  });

  describe("3. 관리자 취소 확정 멱등성", () => {
    it("취소 확정 두 번 → 감사 1회, 두 번째는 alreadyDone", async () => {
      const docId = "c-admin-cancel-1";
      store.set(`consultationRequests/${docId}`, { id: docId, status: "cancel_requested" });

      const res1 = await processConsultationCancel(docId, "admin-1", "admin@coway.test");
      expect(res1.success).toBe(true);
      expect(res1.alreadyDone).toBeUndefined();
      expect(store.get(`consultationRequests/${docId}`).status).toBe("cancelled");
      expect(store.has(`auditLogs/${docId}_cancel_confirmed`)).toBe(true);
      expect(txInstances.length).toBe(1);
      expect(txInstances[0].writes.length).toBe(2); // update doc + audit

      const res2 = await processConsultationCancel(docId, "admin-1", "admin@coway.test");
      expect(res2.success).toBe(true);
      expect(res2.alreadyDone).toBe(true);
      expect(txInstances.length).toBe(2);
      expect(txInstances[1].writes.length).toBe(0); // 0 writes!
    });
  });

  describe("4. 관리자 삭제 완료 (선점 & 재개 & 멱등성)", () => {
    it("완료 건 → purge 0회 호출, alreadyDone", async () => {
      const docId = "c-purged-done";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        isPurged: true,
        relatedPurgedAt: new Date(),
        purgeIncomplete: false,
      });

      const res = await processConsultationDeletion(docId, "admin-1");
      expect(res.success).toBe(true);
      expect(res.alreadyDone).toBe(true);
      expect(mockPurgeLeadImmediately).not.toHaveBeenCalled();
    });

    it("purgeIncomplete 건 → purge 1회 호출 (재개)", async () => {
      const docId = "c-purged-incomplete";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        isPurged: true,
        relatedPurgedAt: new Date(),
        purgeIncomplete: true,
      });

      const res = await processConsultationDeletion(docId, "admin-1");
      expect(res.success).toBe(true);
      expect(mockPurgeLeadImmediately).toHaveBeenCalledTimes(1);
      expect(mockPurgeLeadImmediately).toHaveBeenCalledWith(docId, expect.anything());
      expect(store.has(`auditLogs/${docId}_deletion_completed`)).toBe(true);
    });

    it("선점 10분 이내 → CONFLICT '삭제 처리 중입니다'", async () => {
      const docId = "c-purge-claimed";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        purgeClaimedAt: new Date(Date.now() - 2 * 60 * 1000), // 2 mins ago
      });

      await expect(processConsultationDeletion(docId, "admin-1")).rejects.toThrow("삭제 처리 중입니다.");
      expect(mockPurgeLeadImmediately).not.toHaveBeenCalled();
    });

    it("purge 실패 시 → purgeClaimedAt 선점 해제", async () => {
      const docId = "c-purge-fails";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        status: "cancel_requested",
      });

      mockPurgeLeadImmediately.mockRejectedValueOnce(new Error("Storage disk full"));
      await expect(processConsultationDeletion(docId, "admin-1")).rejects.toThrow("Storage disk full");

      const doc = store.get(`consultationRequests/${docId}`);
      expect(doc.purgeClaimedAt).toBeUndefined(); // claim was deleted!
    });
  });

  describe("5. 리드 수정 (바뀐 필드만 & 동시성 가드)", () => {
    it("같은 값 → 쓰기 0", async () => {
      const docId = "c-up-1";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        leadStage: "consulting",
        priority: "high",
      });

      const res = await runUpdateConsultationRequest(
        { id: docId, leadStage: "consulting", priority: "high" },
        { user: { openId: "admin-1" } }
      );
      expect(res.success).toBe(true);
      expect(txInstances.length).toBe(1);
      expect(txInstances[0].writes.length).toBe(0); // 0 writes!
    });

    it("leadStage 만 변경 → stage_changed 1, assigned 0", async () => {
      const docId = "c-up-2";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        leadStage: "new",
        assigneeId: "agent-1",
      });

      const res = await runUpdateConsultationRequest(
        { id: docId, leadStage: "qualified" },
        { user: { openId: "admin-1" } }
      );
      expect(res.success).toBe(true);
      expect(txInstances.length).toBe(1);

      // Writes: 1 update doc, 1 activity (stage_changed only!), 1 audit
      const writes = txInstances[0].writes;
      expect(writes.length).toBe(3);
      const stageActWrite = writes.find((w) => w.data?.type === "stage_changed");
      const assignedActWrite = writes.find((w) => w.data?.type === "assigned");
      expect(stageActWrite).toBeDefined();
      expect(assignedActWrite).toBeUndefined();
    });

    it("동시 두 건 (tx 재시도 흉내) → 활동 1회", async () => {
      const docId = "c-up-3";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        leadStage: "new",
      });

      // Request 1 succeeds
      await runUpdateConsultationRequest(
        { id: docId, leadStage: "consulting" },
        { user: { openId: "admin-1" } }
      );

      // Request 2 (concurrent retry reading latest store) sees already "consulting"
      await runUpdateConsultationRequest(
        { id: docId, leadStage: "consulting" },
        { user: { openId: "admin-1" } }
      );

      expect(txInstances.length).toBe(2);
      expect(txInstances[0].writes.length).toBe(3);
      expect(txInstances[1].writes.length).toBe(0); // second tx: no changes!
    });
  });

  describe("6. 타임라인 활동 단계 전이 검증 선행", () => {
    it("전이 불가 newStage → assertTransition 실패로 쓰기 0 (활동 미저장)", async () => {
      const docId = "c-trans-fail";
      store.set(`consultationRequests/${docId}`, {
        id: docId,
        leadStage: "won",
      });

      await expect(
        addTimelineActivity({
          consultationId: docId,
          type: "call",
          note: "종료된 건 역주행 시도",
          newStage: "new",
          actorId: "agent-1",
        })
      ).rejects.toThrow();

      // Ensure no activity was created
      const activities = Array.from(store.keys()).filter((k) =>
        k.startsWith(`consultationRequests/${docId}/activities`)
      );
      expect(activities.length).toBe(0);
    });
  });

  describe("7. 재통화 예약 requestId 멱등성", () => {
    it("같은 requestId 두 번 → 감사 2건(첫 번째만), 다른 note → CONFLICT", async () => {
      const docId = "c-cb-test";
      store.set(`consultationRequests/${docId}`, { id: docId, leadStage: "new" });

      const reqId = crypto.randomUUID();
      const callbackAt = new Date("2026-10-20T10:00:00.000Z");

      // First call
      await scheduleLeadCallback({
        consultationId: docId,
        callbackAt,
        note: "내일 오전 재통화",
        actorId: "agent-1",
        requestId: reqId,
      });

      expect(txInstances.length).toBe(1);
      expect(txInstances[0].writes.length).toBe(4); // consult set, act create, 2 audits
      expect(store.has(`auditLogs/cb_${reqId}_activity`)).toBe(true);
      expect(store.has(`auditLogs/cb_${reqId}_scheduled`)).toBe(true);

      // Second call (same requestId, same note)
      await scheduleLeadCallback({
        consultationId: docId,
        callbackAt,
        note: "내일 오전 재통화",
        actorId: "agent-1",
        requestId: reqId,
      });

      expect(txInstances.length).toBe(2);
      expect(txInstances[1].writes.length).toBe(0); // 0 writes!

      // Third call (same requestId, DIFFERENT note) -> CONFLICT!
      await expect(
        scheduleLeadCallback({
          consultationId: docId,
          callbackAt,
          note: "다른 내용의 메모",
          actorId: "agent-1",
          requestId: reqId,
        })
      ).rejects.toThrow(TRPCError);
    });
  });
});
