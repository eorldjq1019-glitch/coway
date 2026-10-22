import { describe, it, expect, vi, beforeEach } from "vitest";

const store = new Map<string, any>();
const mockPurgeLeadImmediately = vi.fn();
let mockCreateError: any = null;

vi.mock("./_core/firestore.js", () => {
  const makeDoc = (path: string): any => {
    const id = path.split("/").pop() || "";
    return {
      id,
      path,
      get: vi.fn(async () => ({ exists: store.has(path), id, data: () => store.get(path) })),
      set: vi.fn(async (d: any, opts?: any) => {
        const ex = opts?.merge ? store.get(path) || {} : {};
        store.set(path, { ...ex, ...d });
      }),
      update: vi.fn(async (d: any) => {
        const ex = store.get(path) || {};
        const up = { ...ex };
        for (const k of Object.keys(d)) {
          if (d[k]?.isDelete || d[k]?.constructor?.name === "DeleteTransform") delete up[k];
          else up[k] = d[k];
        }
        store.set(path, up);
      }),
      create: vi.fn(async (d: any) => {
        if (mockCreateError) throw mockCreateError;
        if (store.has(path)) {
          const err: any = new Error("Document already exists");
          err.code = 6;
          throw err;
        }
        store.set(path, d);
      }),
    };
  };
  return {
    firestore: {
      collection: (col: string) => ({
        doc: (id?: string) => makeDoc(id ? `${col}/${id}` : `${col}/gen-${crypto.randomUUID()}`),
      }),
      runTransaction: async (cb: any) => {
        const txWrites: Array<() => void> = [];
        const tx = {
          get: async (ref: any) => ({
            exists: store.has(ref.path),
            id: ref.id,
            data: () => store.get(ref.path),
          }),
          update: (ref: any, d: any) => {
            txWrites.push(() => {
              const cur = store.get(ref.path) || {};
              store.set(ref.path, { ...cur, ...d });
            });
          },
          set: (ref: any, d: any, opts?: any) => {
            txWrites.push(() => {
              const cur = opts?.merge ? store.get(ref.path) || {} : {};
              store.set(ref.path, { ...cur, ...d });
            });
          },
          create: (ref: any, d: any) => {
            if (mockCreateError) throw mockCreateError;
            if (store.has(ref.path)) {
              const err: any = new Error("Document already exists in tx");
              err.code = 6;
              throw err;
            }
            txWrites.push(() => store.set(ref.path, d));
          },
        };
        const res = await cb(tx);
        for (const w of txWrites) w();
        return res;
      },
    },
  };
});

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn().mockResolvedValue(undefined),
  assertLeadAccess: vi.fn(),
}));

vi.mock("./db/retention.js", () => ({
  purgeLeadImmediately: (...args: any[]) => mockPurgeLeadImmediately(...args),
}));

import { processConsultationDeletion, ensureAuditOnce } from "./db/consultationGuards.js";
import { runUpdateConsultationRequest } from "./procedures/updateConsultationRequest.js";

describe("IDM2B2 — 삭제 완료 재확인·감사 보장·미배정 기록", () => {
  beforeEach(() => {
    store.clear();
    mockPurgeLeadImmediately.mockReset();
    mockCreateError = null;
  });

  it("1. purge 후 문서가 purgeIncomplete → 감사 0·선점 해제·응답 purgeIncomplete true", async () => {
    const id = "lead-inc-1";
    store.set(`consultationRequests/${id}`, { id, status: "cancel_requested" });
    mockPurgeLeadImmediately.mockImplementation(async () => {
      store.set(`consultationRequests/${id}`, {
        id,
        isPurged: true,
        relatedPurgedAt: new Date(),
        purgeIncomplete: true,
      });
    });

    const res = await processConsultationDeletion(id, "admin-1");
    expect(res.success).toBe(true);
    expect(res.preserved).toBe(false);
    expect((res as any).purgeIncomplete).toBe(true);
    expect(store.has(`auditLogs/${id}_deletion_completed`)).toBe(false);
    const doc = store.get(`consultationRequests/${id}`);
    expect(doc.purgeClaimedAt).toBeUndefined();
  });

  it("2. purge 완료 → 감사 1·선점 해제·성공 응답", async () => {
    const id = "lead-done-1";
    store.set(`consultationRequests/${id}`, { id, status: "cancel_requested" });
    mockPurgeLeadImmediately.mockImplementation(async () => {
      store.set(`consultationRequests/${id}`, {
        id,
        isPurged: true,
        relatedPurgedAt: new Date(),
      });
    });

    const res = await processConsultationDeletion(id, "admin-1");
    expect(res.success).toBe(true);
    expect(res.preserved).toBe(false);
    expect((res as any).purgeIncomplete).toBeUndefined();
    expect(store.has(`auditLogs/${id}_deletion_completed`)).toBe(true);
    const doc = store.get(`consultationRequests/${id}`);
    expect(doc.purgeClaimedAt).toBeUndefined();
  });

  it("3. 감사 create 가 PERMISSION_DENIED → throw", async () => {
    const permErr: any = new Error("Missing or insufficient permissions");
    permErr.code = 7;
    mockCreateError = permErr;

    await expect(ensureAuditOnce("bad-audit", { action: "test" })).rejects.toThrow("Missing or insufficient permissions");
  });

  it("4. 이미 완료된 건(alreadyDone) 호출 → ensureAuditOnce 1회 (빠진 감사 채움)", async () => {
    const id = "lead-missing-audit";
    store.set(`consultationRequests/${id}`, {
      id,
      isPurged: true,
      relatedPurgedAt: new Date(),
      purgeIncomplete: false,
    });

    expect(store.has(`auditLogs/${id}_deletion_completed`)).toBe(false);
    const res = await processConsultationDeletion(id, "admin-1", "admin@coway.test");
    expect(res.success).toBe(true);
    expect(res.alreadyDone).toBe(true);
    expect(store.has(`auditLogs/${id}_deletion_completed`)).toBe(true);
  });

  it("5. 미배정(null) → 활동 본문 '담당 배정을 변경했습니다.'·metadata assigneeId null", async () => {
    const id = "lead-unassign-1";
    store.set(`consultationRequests/${id}`, {
      id,
      leadStage: "consulting",
      assigneeId: "old-agent",
      assigneeName: "김철수",
    });

    const res = await runUpdateConsultationRequest(
      { id, assigneeId: null, assigneeName: null },
      { user: { openId: "admin-1", role: "manager" } }
    );
    expect(res.success).toBe(true);
    const act = Array.from(store.values()).find((v) => v.consultationId === id && v.type === "assigned");
    expect(act).toBeDefined();
    expect(act.body).toBe("담당 배정을 변경했습니다.");
    expect(act.metadataJson?.assigneeId).toBeNull();
    expect(act.metadataJson?.assigneeName).toBeNull();
  });
});
