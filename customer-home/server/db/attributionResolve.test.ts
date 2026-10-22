import { describe, it, expect, beforeEach, vi } from "vitest";
import { resolveAttributionDispute } from "./attributionResolve.js";

const { store, state, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};
  const state = { writeCount: 0 };

  function assertNoUndefined(obj: any, path = "") {
    if (obj === undefined) throw new Error(`Cannot use "undefined" as a Firestore value (found in field "${path}")`);
    if (obj && typeof obj === "object" && !(obj instanceof Date) && (obj as any)._seconds === undefined) {
      for (const [k, v] of Object.entries(obj)) assertNoUndefined(v, path ? `${path}.${k}` : k);
    }
  }

  class StrictMockTx {
    private written = false;
    async get(target: any) {
      if (this.written) throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
      return target.get();
    }
    set(docRef: any, data: any, options?: { merge?: boolean }) {
      assertNoUndefined(data);
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      store[col][id] = options?.merge && store[col][id] ? { ...store[col][id], ...data } : { ...data };
    }
    update(docRef: any, data: any) {
      assertNoUndefined(data);
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      const updated = { ...(store[col][id] || {}) };
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === "object" && ((v as any).constructor?.name === "DeleteTransform" || (v as any)._methodName === "delete")) {
          delete updated[k];
        } else {
          updated[k] = v;
        }
      }
      store[col][id] = updated;
    }
  }

  function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 2000) {
    return {
      _isQuery: true,
      where: (field: string, op: string, val: any) => makeQuery(colName, [...filters, { field, op, val }], limitVal),
      limit: (l: number) => makeQuery(colName, filters, l),
      get: async () => {
        let entries = Object.entries(store[colName] || {});
        for (const f of filters) {
          if (f.op === "==") entries = entries.filter(([_, d]) => d[f.field] === f.val);
        }
        if (limitVal) entries = entries.slice(0, limitVal);
        const docs = entries.map(([id, data]) => ({ id, ref: { _path: `${colName}/${id}` }, exists: true, data: () => ({ ...data }) }));
        return { docs, empty: docs.length === 0, size: docs.length };
      },
    };
  }

  let autoIdCounter = 1;
  function makeDoc(colName: string, docId?: string) {
    const id = docId || `auto_${autoIdCounter++}`;
    return {
      _path: `${colName}/${id}`,
      id,
      get: async () => ({ exists: Boolean(store[colName]?.[id]), id, data: () => store[colName]?.[id] ? { ...store[colName][id] } : undefined }),
      set: async (data: any, options?: { merge?: boolean }) => {
        assertNoUndefined(data);
        state.writeCount++;
        store[colName] = store[colName] || {};
        store[colName][id] = options?.merge && store[colName][id] ? { ...store[colName][id], ...data } : { ...data };
      },
      update: async (data: any) => {
        assertNoUndefined(data);
        state.writeCount++;
        store[colName] = store[colName] || {};
        store[colName][id] = { ...(store[colName][id] || {}), ...data };
      },
    };
  }

  const mockFirestore = {
    collection: (col: string) => ({
      doc: (id?: string) => makeDoc(col, id),
      where: (f: string, op: string, v: any) => makeQuery(col, [{ field: f, op, val: v }]),
      get: async () => makeQuery(col).get(),
    }),
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => cb(new StrictMockTx()),
  };

  return { store, state, mockFirestore };
});

vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

describe("attributionResolve (S2 & FIX10)", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    state.writeCount = 0;
  });

  it("미확정 건 귀속 변경: 상담 코드 변경·usage 변경·approved→requested·스냅샷 삭제·지점 유지", async () => {
    store.attributionDisputes = {
      disp1: { id: "disp1", existingId: "c1", firstCode: "P_OLD", lastCode: "P_NEW", status: "open" },
    };
    store.consultationRequests = {
      c1: { referralCode: "P_OLD", branchId: "branch-gangnam", rewardStatus: "approved", rewardPricingMode: "product_category", rewardPricingSnapshot: { amount: 350000 } },
    };
    store.referralUsages = {
      u1: { consultationId: "c1", referralCode: "P_OLD", customerName: "홍길동" },
    };

    await resolveAttributionDispute("disp1", "P_NEW", "admin-tester");

    expect(store.attributionDisputes.disp1.status).toBe("resolved");
    expect(store.attributionDisputes.disp1.resolvedCode).toBe("P_NEW");
    expect(store.attributionDisputes.disp1.resolvedBy).toBe("admin-tester");

    const c = store.consultationRequests.c1;
    expect(c.referralCode).toBe("P_NEW");
    expect(c.branchId).toBe("branch-gangnam");
    expect(c.rewardStatus).toBe("requested");
    expect(c.rewardPricingMode).toBeUndefined();
    expect(c.rewardPricingSnapshot).toBeUndefined();
    expect(c.rewardResetReason).toBe("새 파트너 기준 재승인 필요");
    expect(store.referralUsages.u1.referralCode).toBe("P_NEW");

    const auditEntries = Object.values(store.auditLogs || {});
    expect(auditEntries.length).toBeGreaterThanOrEqual(1);
    const audit = auditEntries.find((a: any) => a.action === "settlement.resolve_attribution_dispute");
    expect(audit).toBeDefined();
    expect(audit.actorId).toBe("admin-tester");
    expect(audit.entityId).toBe("disp1");
  });

  it("확정 건 거부·쓰기 0회: confirmed 또는 paid 상태면 PRECONDITION_FAILED", async () => {
    store.attributionDisputes = {
      disp_conf: { id: "disp_conf", existingId: "c_conf", firstCode: "P_OLD", lastCode: "P_NEW", status: "open" },
      disp_paid: { id: "disp_paid", existingId: "c_paid", firstCode: "P_OLD", lastCode: "P_NEW", status: "open" },
    };
    store.consultationRequests = {
      c_conf: { referralCode: "P_OLD", rewardStatus: "confirmed", rewardSettlementId: "2026-10_P_OLD" },
      c_paid: { referralCode: "P_OLD", rewardStatus: "paid", rewardSettlementId: "2026-10_P_OLD" },
    };

    const initialWrites = state.writeCount;
    await expect(resolveAttributionDispute("disp_conf", "P_NEW", "admin-tester")).rejects.toThrow("확정 후에는 정산 조정(공제·추가)으로 처리하세요");
    await expect(resolveAttributionDispute("disp_paid", "P_NEW", "admin-tester")).rejects.toThrow("확정 후에는 정산 조정(공제·추가)으로 처리하세요");
    expect(state.writeCount).toBe(initialWrites);
    expect(store.attributionDisputes.disp_conf.status).toBe("open");
    expect(store.consultationRequests.c_conf.referralCode).toBe("P_OLD");
  });

  it("referralCode 없는 상담의 분쟁 해결이 성공하고 감사 문서에 undefined 필드 없음", async () => {
    store.attributionDisputes = {
      disp_no_ref: { id: "disp_no_ref", existingId: "c_no_ref", firstCode: "P_OLD", lastCode: "P_NEW", status: "open" },
    };
    store.consultationRequests = {
      c_no_ref: { rewardStatus: "requested" }, // referralCode omitted
    };

    await resolveAttributionDispute("disp_no_ref", "P_NEW", "admin-tester");

    const auditEntries = Object.values(store.auditLogs || {});
    const audit = auditEntries.find((a: any) => a.action === "settlement.resolve_attribution_dispute");
    expect(audit).toBeDefined();
    expect(audit.beforeJson.referralCode).toBeNull();
    expect(audit.beforeJson.rewardStatus).toBe("requested");
    expect(audit.afterJson.resolvedCode).toBe("P_NEW");

    const checkNoUndefined = (v: any) => {
      if (v === undefined) throw new Error("Found undefined in audit log");
      if (v && typeof v === "object") Object.values(v).forEach(checkNoUndefined);
    };
    expect(() => checkNoUndefined(audit)).not.toThrow();
  });

  it("resolved 문서 재해결 시 거부 및 쓰기 0", async () => {
    store.attributionDisputes = {
      disp_res: { id: "disp_res", existingId: "c1", firstCode: "P_OLD", lastCode: "P_NEW", status: "resolved" },
    };
    store.consultationRequests = {
      c1: { referralCode: "P_OLD", rewardStatus: "requested" },
    };
    const initialWrites = state.writeCount;
    await expect(resolveAttributionDispute("disp_res", "P_NEW", "admin-tester")).rejects.toThrow("열려 있는 분쟁만 해결할 수 있습니다");
    expect(state.writeCount).toBe(initialWrites);
  });

  it("resolvedCode가 firstCode/lastCode에 없으면 (OTHER) BAD_REQUEST 및 쓰기 0", async () => {
    store.attributionDisputes = {
      disp_other: { id: "disp_other", existingId: "c1", firstCode: "P_OLD", lastCode: "P_NEW", status: "open" },
    };
    store.consultationRequests = {
      c1: { referralCode: "P_OLD", rewardStatus: "requested" },
    };
    const initialWrites = state.writeCount;
    await expect(resolveAttributionDispute("disp_other", "OTHER", "admin-tester")).rejects.toThrow("해결 코드는 firstCode 또는 lastCode 중 하나여야 합니다");
    expect(state.writeCount).toBe(initialWrites);
  });
});
