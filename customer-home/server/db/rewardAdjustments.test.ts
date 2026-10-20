import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  listAdjustments,
  resolveAdjustment,
  listApprovedAdjustmentsForMonth,
} from "./rewardAdjustments.js";

const { store, makeDoc, makeQuery, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};

  function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 301) {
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

  function makeDoc(colName: string, docId: string) {
    return {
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
      set: async (data: any) => {
        store[colName] = store[colName] || {};
        store[colName][docId] = JSON.parse(JSON.stringify(data));
      },
      update: async (data: any) => {
        store[colName] = store[colName] || {};
        store[colName][docId] = { ...(store[colName][docId] || {}), ...JSON.parse(JSON.stringify(data)) };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => makeDoc(colName, docId),
      where: (field: string, op: string, val: any) => makeQuery(colName, [{ field, op, val }]),
      get: async () => makeQuery(colName).get(),
    }),
    runTransaction: async (cb: any) => {
      const tx = {
        get: async (target: any) => target.get(),
        set: async (docRef: any, data: any) => docRef.set(data),
        update: async (docRef: any, data: any) => docRef.update(data),
      };
      return cb(tx);
    },
  };

  return { store, makeDoc, makeQuery, mockFirestore };
});

vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));

describe("rewardAdjustments fail-closed & limit (S2)", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
  });

  it("listApprovedAdjustmentsForMonth: 301건 존재 시 PRECONDITION_FAILED 거부 (fail-closed)", async () => {
    store.rewardAdjustments = {};
    for (let i = 1; i <= 301; i++) {
      store.rewardAdjustments[`adj_${i}`] = {
        consultationId: `c_${i}`,
        partnerCode: "P1",
        amount: -10000,
        applyMonth: "2026-11",
        status: i <= 10 ? "approved" : "candidate",
      };
    }

    await expect(listApprovedAdjustmentsForMonth("2026-11")).rejects.toThrow(
      "이번 달 공제 대상이 300건을 넘어 자동 마감할 수 없습니다 — 개발자 확인 필요"
    );
  });

  it("status 필터가 상한 전에 적용: 300건 이하인 경우 모든 상태 중 approved만 정확히 필터", async () => {
    store.rewardAdjustments = {};
    for (let i = 1; i <= 150; i++) {
      store.rewardAdjustments[`adj_${i}`] = {
        consultationId: `c_${i}`,
        partnerCode: `P${i}`,
        amount: -10000,
        applyMonth: "2026-11",
        status: i <= 50 ? "approved" : (i <= 100 ? "candidate" : "waived"),
      };
    }

    const res = await listApprovedAdjustmentsForMonth("2026-11");
    expect(res).toHaveLength(50);
    expect(res.every((d) => d.status === "approved")).toBe(true);
  });

  it("listAdjustments: 301건 조회 시 300건 반환 및 truncated: true 표시", async () => {
    store.rewardAdjustments = {};
    for (let i = 1; i <= 301; i++) {
      store.rewardAdjustments[`adj_${i}`] = {
        consultationId: `c_${i}`,
        partnerCode: "P1",
        amount: -10000,
        status: "candidate",
        createdAt: new Date(2026, 9, 1, 0, i).toISOString(),
      };
    }

    const res = await listAdjustments("candidate");
    expect(res).toHaveLength(300);
    expect((res as any).truncated).toBe(true);
  });
});
