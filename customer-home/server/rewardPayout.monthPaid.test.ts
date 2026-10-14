import { describe, it, expect, beforeEach, vi } from "vitest";
import { setPartnerPaid, payAllRemaining } from "./db/rewardPayout.js";

const store: Record<string, Record<string, any>> = {};
let writeCount = 0;

class StrictMockTx {
  private written = false;

  async get(refOrQuery: any) {
    if (this.written) {
      throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    }
    if (refOrQuery._isQuery) {
      return refOrQuery.get();
    }
    if (refOrQuery._path === "consultationRequests/c_fail") {
      throw new Error("상담 문서 읽기 실패");
    }
    const [col, id] = refOrQuery._path.split("/");
    const exists = Boolean(store[col]?.[id]);
    return {
      exists,
      id,
      ref: refOrQuery,
      data: () => (exists ? JSON.parse(JSON.stringify(store[col][id])) : undefined),
    };
  }

  set(ref: any, data: any) {
    this.written = true;
    writeCount++;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    store[col][id] = JSON.parse(JSON.stringify(data));
  }

  update(ref: any, data: any) {
    this.written = true;
    writeCount++;
    const [col, id] = ref._path.split("/");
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

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 500) => ({
          _isQuery: true,
          where: (f: string, op: string, v: any) => queryObj([...filters, { field: f, op, val: v }], limitVal),
          limit: (n: number) => queryObj(filters, n),
          get: async () => {
            const col = store[colName] || {};
            let entries = Object.entries(col);
            for (const { field, val } of filters) {
              entries = entries.filter(([_, d]) => d[field] === val);
            }
            const docs = entries.slice(0, limitVal).map(([id, d]) => ({
              id,
              ref: { _path: `${colName}/${id}` },
              data: () => JSON.parse(JSON.stringify(d)),
            }));
            return {
              docs,
              empty: docs.length === 0,
              size: docs.length,
            };
          },
        });

        return {
          ...queryObj(),
          doc: (docId: string) => ({
            _path: `${colName}/${docId}`,
            id: docId,
            get: async () => {
              const exists = Boolean(store[colName]?.[docId]);
              return {
                exists,
                id: docId,
                data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
              };
            },
            set: async (d: any) => {
              writeCount++;
              store[colName] = store[colName] || {};
              store[colName][docId] = JSON.parse(JSON.stringify(d));
            },
            update: async (d: any) => {
              writeCount++;
              store[colName] = store[colName] || {};
              const existing = store[colName][docId] || {};
              const updated = { ...existing };
              for (const [k, v] of Object.entries(d)) {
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
              store[colName][docId] = JSON.parse(JSON.stringify(updated));
            },
          }),
        };
      },
      runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
        const tx = new StrictMockTx();
        return cb(tx);
      },
    },
  };
});

describe("RWG — 달 전체 지급 완료 표시 (monthPaid)", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    writeCount = 0;
  });

  it("(a) 확정 회원 0명 + 달 confirmed → payAllRemaining 후 달 status paid·paidStatus paid", async () => {
    store.settlements = {
      "2026-10": { status: "confirmed", confirmedPartners: 0, paidPartners: 0 },
    };
    store.partnerSettlements = {};

    const res = await payAllRemaining({ yearMonth: "2026-10", actorId: "admin" });
    expect(res.paidCount).toBe(0);
    expect(res.failed).toEqual([]);
    expect(res.monthStatus).toBe("paid");
    expect(store.settlements["2026-10"].status).toBe("paid");
    expect(store.settlements["2026-10"].paidStatus).toBe("paid");
    expect(store.settlements["2026-10"].paidAt).toBeDefined();
  });

  it("(b) 회원 2명 중 1명 실패 → 달 confirmed 유지·paidStatus 없음", async () => {
    store.settlements = {
      "2026-10": { status: "confirmed", confirmedPartners: 2, paidPartners: 0 },
    };
    store.partnerSettlements = {
      "2026-10_p1": { status: "confirmed", partnerCode: "p1", yearMonth: "2026-10", snapshot: { items: [{ consultationId: "c1" }] } },
      "2026-10_p2": { status: "confirmed", partnerCode: "p2", yearMonth: "2026-10", snapshot: { items: [{ consultationId: "c_fail" }] } },
    };
    store.consultationRequests = {
      c1: { rewardStatus: "confirmed" },
    };

    const res = await payAllRemaining({ yearMonth: "2026-10", actorId: "admin" });
    expect(res.paidCount).toBe(1);
    expect(res.failed).toHaveLength(1);
    expect(res.failed[0].partnerCode).toBe("p2");
    expect(res.monthStatus).toBe("confirmed");
    expect(store.settlements["2026-10"].status).toBe("confirmed");
    expect(store.settlements["2026-10"].paidStatus).toBeUndefined();
    expect(store.settlements["2026-10"].paidPartners).toBe(1);
  });

  it("(c) 회원 지급 되돌리기 → paidStatus 삭제", async () => {
    store.settlements = {
      "2026-10": { status: "paid", paidStatus: "paid", confirmedPartners: 2, paidPartners: 2 },
    };
    store.partnerSettlements = {
      "2026-10_p1": { status: "paid", partnerCode: "p1", yearMonth: "2026-10", snapshot: { items: [{ consultationId: "c1" }] } },
      "2026-10_p2": { status: "paid", partnerCode: "p2", yearMonth: "2026-10", snapshot: { items: [{ consultationId: "c2" }] } },
    };
    store.consultationRequests = {
      c1: { rewardStatus: "paid" },
      c2: { rewardStatus: "paid" },
    };

    const res = await setPartnerPaid({
      yearMonth: "2026-10",
      partnerCode: "p2",
      paid: false,
      actorId: "admin",
      reason: "계좌 오류로 지급 취소",
    });
    expect(res.status).toBe("confirmed");
    expect(res.monthStatus).toBe("confirmed");
    expect(res.paidPartners).toBe(1);
    expect(store.settlements["2026-10"].status).toBe("confirmed");
    expect(store.settlements["2026-10"].paidStatus).toBeUndefined();
    expect(store.settlements["2026-10"].paidPartners).toBe(1);
  });

  it("(d) 달 closed → PRECONDITION_FAILED·쓰기 0회", async () => {
    store.settlements = {
      "2026-10": { status: "closed", confirmedPartners: 0, paidPartners: 0 },
    };
    store.partnerSettlements = {};

    writeCount = 0;
    await expect(
      payAllRemaining({ yearMonth: "2026-10", actorId: "admin" })
    ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(writeCount).toBe(0);
  });
});
