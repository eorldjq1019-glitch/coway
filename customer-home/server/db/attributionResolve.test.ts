import { describe, it, expect, beforeEach, vi } from "vitest";
import { resolveAttributionDispute } from "./attributionResolve.js";

const { store, state, StrictMockTx, makeDoc, makeQuery, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};
  const state = { writeCount: 0 };

  class StrictMockTx {
    private written = false;

    async get(target: any) {
      if (this.written) {
        throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
      }
      return target.get();
    }

    set(docRef: any, data: any, options?: { merge?: boolean }) {
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      if (options?.merge && store[col][id]) {
        store[col][id] = { ...store[col][id], ...JSON.parse(JSON.stringify(data)) };
      } else {
        store[col][id] = JSON.parse(JSON.stringify(data));
      }
    }

    update(docRef: any, data: any) {
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      const existing = store[col][id] || {};
      const updated = { ...existing };
      for (const [k, v] of Object.entries(data)) {
        if (
          v &&
          typeof v === "object" &&
          ((v as any).constructor?.name === "DeleteTransform" ||
            (v as any).methodName === "FieldValue.delete" ||
            (v as any)._methodName === "delete")
        ) {
          delete updated[k];
        } else {
          updated[k] = v;
        }
      }
      store[col][id] = JSON.parse(JSON.stringify(updated));
    }
  }

  function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 2000) {
    return {
      _isQuery: true,
      where: (field: string, op: string, val: any) => makeQuery(colName, [...filters, { field, op, val }], limitVal),
      limit: (l: number) => makeQuery(colName, filters, l),
      get: async () => {
        const col = store[colName] || {};
        let entries = Object.entries(col);
        for (const f of filters) {
          if (f.op === "==") {
            entries = entries.filter(([_, data]) => data[f.field] === f.val);
          }
        }
        if (limitVal) entries = entries.slice(0, limitVal);
        const docs = entries.map(([id, data]) => ({
          id,
          ref: { _path: `${colName}/${id}` },
          exists: true,
          data: () => JSON.parse(JSON.stringify(data)),
        }));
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
      get: async () => {
        const exists = Boolean(store[colName]?.[id]);
        return {
          exists,
          id,
          data: () => (exists ? JSON.parse(JSON.stringify(store[colName][id])) : undefined),
        };
      },
      set: async (data: any, options?: { merge?: boolean }) => {
        state.writeCount++;
        store[colName] = store[colName] || {};
        if (options?.merge && store[colName][id]) {
          store[colName][id] = { ...store[colName][id], ...JSON.parse(JSON.stringify(data)) };
        } else {
          store[colName][id] = JSON.parse(JSON.stringify(data));
        }
      },
      update: async (data: any) => {
        state.writeCount++;
        store[colName] = store[colName] || {};
        store[colName][id] = { ...(store[colName][id] || {}), ...JSON.parse(JSON.stringify(data)) };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId?: string) => makeDoc(colName, docId),
      where: (field: string, op: string, val: any) => makeQuery(colName, [{ field, op, val }]),
      get: async () => makeQuery(colName).get(),
    }),
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
      const tx = new StrictMockTx();
      return cb(tx);
    },
  };

  return { store, state, StrictMockTx, makeDoc, makeQuery, mockFirestore };
});

vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

describe("attributionResolve (S2)", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    state.writeCount = 0;
  });

  it("미확정 건 귀속 변경: 상담 코드 변경·usage 변경·approved→requested·스냅샷 삭제·지점 유지", async () => {
    store.attributionDisputes = {
      disp1: {
        id: "disp1",
        existingId: "c1",
        firstCode: "P_OLD",
        lastCode: "P_NEW",
        status: "open",
      },
    };
    store.consultationRequests = {
      c1: {
        referralCode: "P_OLD",
        branchId: "branch-gangnam",
        rewardStatus: "approved",
        rewardPricingMode: "product_category",
        rewardPricingSnapshot: { amount: 350000 },
      },
    };
    store.referralUsages = {
      u1: {
        consultationId: "c1",
        referralCode: "P_OLD",
        customerName: "홍길동",
      },
    };

    await resolveAttributionDispute("disp1", "P_NEW", "admin-tester");

    // 분쟁 문서 resolved
    expect(store.attributionDisputes.disp1.status).toBe("resolved");
    expect(store.attributionDisputes.disp1.resolvedCode).toBe("P_NEW");
    expect(store.attributionDisputes.disp1.resolvedBy).toBe("admin-tester");

    // 상담 문서: 코드 변경, 지점 유지, approved -> requested, 스냅샷 삭제, 사유 기록
    const c = store.consultationRequests.c1;
    expect(c.referralCode).toBe("P_NEW");
    expect(c.branchId).toBe("branch-gangnam");
    expect(c.rewardStatus).toBe("requested");
    expect(c.rewardPricingMode).toBeUndefined();
    expect(c.rewardPricingSnapshot).toBeUndefined();
    expect(c.rewardResetReason).toBe("새 파트너 기준 재승인 필요");

    // referralUsages 문서 변경
    expect(store.referralUsages.u1.referralCode).toBe("P_NEW");

    // 감사 로그 tx.set 기록
    const auditEntries = Object.values(store.auditLogs || {});
    expect(auditEntries.length).toBeGreaterThanOrEqual(1);
    const audit = auditEntries.find((a: any) => a.action === "settlement.resolve_attribution_dispute");
    expect(audit).toBeDefined();
    expect(audit.actorId).toBe("admin-tester");
    expect(audit.entityId).toBe("disp1");
  });

  it("확정 건 거부·쓰기 0회: confirmed 또는 paid 상태면 PRECONDITION_FAILED", async () => {
    store.attributionDisputes = {
      disp_conf: {
        id: "disp_conf",
        existingId: "c_conf",
        firstCode: "P_OLD",
        lastCode: "P_NEW",
        status: "open",
      },
      disp_paid: {
        id: "disp_paid",
        existingId: "c_paid",
        firstCode: "P_OLD",
        lastCode: "P_NEW",
        status: "open",
      },
    };
    store.consultationRequests = {
      c_conf: {
        referralCode: "P_OLD",
        rewardStatus: "confirmed",
        rewardSettlementId: "2026-10_P_OLD",
      },
      c_paid: {
        referralCode: "P_OLD",
        rewardStatus: "paid",
        rewardSettlementId: "2026-10_P_OLD",
      },
    };

    const initialWrites = state.writeCount;

    await expect(
      resolveAttributionDispute("disp_conf", "P_NEW", "admin-tester")
    ).rejects.toThrow("확정 후에는 정산 조정(공제·추가)으로 처리하세요");

    await expect(
      resolveAttributionDispute("disp_paid", "P_NEW", "admin-tester")
    ).rejects.toThrow("확정 후에는 정산 조정(공제·추가)으로 처리하세요");

    expect(state.writeCount).toBe(initialWrites);
    expect(store.attributionDisputes.disp_conf.status).toBe("open");
    expect(store.consultationRequests.c_conf.referralCode).toBe("P_OLD");
  });
});
