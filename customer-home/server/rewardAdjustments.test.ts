import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  listAdjustments,
  resolveAdjustment,
  listApprovedAdjustmentsForMonth,
} from "./db/rewardAdjustments.js";
import { firestore } from "./_core/firestore.js";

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
    store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
  }
}

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 300) => ({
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
              store[colName][docId] = { ...existing, ...JSON.parse(JSON.stringify(d)) };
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

describe("server/rewardAdjustments", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    writeCount = 0;
  });

  describe("resolveAdjustment", () => {
    it("apply 열린 달 → approved·applyMonth", async () => {
      store.rewardAdjustments = {
        c1: { status: "candidate", amount: -100000, partnerCode: "p1" },
      };
      store.settlements = {
        "2026-11": { status: "open" },
      };

      const res = await resolveAdjustment({
        consultationId: "c1",
        action: "apply",
        applyMonth: "2026-11",
        actorId: "admin",
        reason: "11월 정산에서 차감 승인",
      });

      expect(res).toBe("approved");
      expect(store.rewardAdjustments.c1.status).toBe("approved");
      expect(store.rewardAdjustments.c1.applyMonth).toBe("2026-11");
      expect(store.rewardAdjustments.c1.resolvedBy).toBe("admin");
      expect(store.rewardAdjustments.c1.resolveReason).toBe("11월 정산에서 차감 승인");
    });

    it("apply 마감 달 → PRECONDITION_FAILED·쓰기 0회", async () => {
      store.rewardAdjustments = {
        c2: { status: "candidate", amount: -50000, partnerCode: "p1" },
      };
      store.settlements = {
        "2026-10": { status: "closed" },
      };

      writeCount = 0;
      await expect(
        resolveAdjustment({
          consultationId: "c2",
          action: "apply",
          applyMonth: "2026-10",
          actorId: "admin",
          reason: "마감 달 차감 시도",
        })
      ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      expect(writeCount).toBe(0);
      expect(store.rewardAdjustments.c2.status).toBe("candidate");
    });

    it("waive → waived", async () => {
      store.rewardAdjustments = {
        c3: { status: "candidate", amount: -50000, partnerCode: "p1" },
      };

      const res = await resolveAdjustment({
        consultationId: "c3",
        action: "waive",
        actorId: "admin",
        reason: "대표 특별 면제 승인",
      });

      expect(res).toBe("waived");
      expect(store.rewardAdjustments.c3.status).toBe("waived");
      expect(store.rewardAdjustments.c3.resolvedBy).toBe("admin");
      expect(store.rewardAdjustments.c3.resolveReason).toBe("대표 특별 면제 승인");
    });

    it("이미 approved 재처리 → CONFLICT", async () => {
      store.rewardAdjustments = {
        c4: { status: "approved", amount: -100000, partnerCode: "p1" },
      };

      await expect(
        resolveAdjustment({
          consultationId: "c4",
          action: "waive",
          actorId: "admin",
          reason: "이미 승인된 것 면제 시도",
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("listApprovedAdjustmentsForMonth", () => {
    it("listApprovedAdjustmentsForMonth 가 approved 만 반환", async () => {
      store.rewardAdjustments = {
        c1: { status: "approved", applyMonth: "2026-11", amount: -100000 },
        c2: { status: "candidate", applyMonth: "2026-11", amount: -50000 },
        c3: { status: "applied", applyMonth: "2026-11", amount: -70000 },
        c4: { status: "approved", applyMonth: "2026-12", amount: -80000 },
      };

      const res = await listApprovedAdjustmentsForMonth("2026-11");
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe("c1");
      expect(res[0].status).toBe("approved");

      // tx 전달 시에도 동일하게 작동
      const txRes = await firestore.runTransaction(async (tx) => {
        return listApprovedAdjustmentsForMonth("2026-11", tx);
      });
      expect(txRes).toHaveLength(1);
      expect(txRes[0].id).toBe("c1");
    });
  });

  describe("listAdjustments", () => {
    it("status별 목록을 createdAt 오름차순으로 반환", async () => {
      store.rewardAdjustments = {
        c1: { status: "candidate", amount: -100000, createdAt: "2026-10-10T10:00:00Z" },
        c2: { status: "candidate", amount: -50000, createdAt: "2026-10-08T10:00:00Z" },
        c3: { status: "waived", amount: -30000, createdAt: "2026-10-09T10:00:00Z" },
      };

      const res = await listAdjustments("candidate");
      expect(res).toHaveLength(2);
      expect(res[0].id).toBe("c2");
      expect(res[1].id).toBe("c1");
    });
  });
});
