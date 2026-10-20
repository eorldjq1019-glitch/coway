import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const store: Record<string, Record<string, any>> = {};
let auditFailNext = false;

class MockTx {
  private written = false;
  private pending: Array<() => void> = [];

  async get(docRef: any) {
    if (this.written) {
      throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    }
    const [col, id] = docRef._path.split("/");
    const exists = Boolean(store[col]?.[id]);
    return {
      exists,
      id,
      data: () => (exists ? JSON.parse(JSON.stringify(store[col][id])) : undefined),
    };
  }

  set(docRef: any, data: any, options?: { merge?: boolean }) {
    this.written = true;
    const [col, id] = docRef._path.split("/");
    if (col === "auditLogs" && auditFailNext) {
      throw new Error("Audit log database failure");
    }
    this.pending.push(() => {
      store[col] = store[col] || {};
      if (options?.merge && store[col][id]) {
        store[col][id] = { ...store[col][id], ...JSON.parse(JSON.stringify(data)) };
      } else {
        store[col][id] = JSON.parse(JSON.stringify(data));
      }
    });
  }

  update(docRef: any, data: any) {
    this.written = true;
    const [col, id] = docRef._path.split("/");
    this.pending.push(() => {
      store[col] = store[col] || {};
      const existing = store[col][id] || {};
      store[col][id] = { ...existing, ...JSON.parse(JSON.stringify(data)) };
    });
  }

  commit() {
    for (const apply of this.pending) apply();
  }
}

let txQueue: Promise<any> = Promise.resolve();

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => ({
        doc: (docId = `auto_${Math.random().toString(36).slice(2, 8)}`) => ({
          _path: `${colName}/${docId}`,
          get: async () => {
            const exists = Boolean(store[colName]?.[docId]);
            return {
              exists,
              id: docId,
              data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
            };
          },
        }),
      }),
      runTransaction: async (cb: (tx: MockTx) => Promise<any>) => {
        // serialize transactions to simulate atomic concurrency
        const res = txQueue.then(async () => {
          const tx = new MockTx();
          const result = await cb(tx);
          tx.commit();
          return result;
        });
        txQueue = res.catch(() => {});
        return await res;
      },
    },
  };
});

import {
  SETTLEMENT_POLICY_KEY,
  PRODUCT_CATEGORY_START_ENABLED,
  getSettlementPolicyState,
  getSettlementPolicyHistory,
  appendSettlementPolicyVersion,
} from "./settlementPolicy.js";

describe("settlementPolicy", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    auditFailNext = false;
    txQueue = Promise.resolve();
  });

  it("1. 정책 문서가 없으면 { state: 'not_started' } 반환", async () => {
    const res = await getSettlementPolicyState();
    expect(res).toEqual({ state: "not_started" });
  });

  it("2. effectiveAt이 미래면 이전 버전 또는 not_started 반환", async () => {
    const pastTime = new Date(Date.now() - 3600000).toISOString();
    const futureTime = new Date(Date.now() + 3600000).toISOString();

    store.siteSettings = {
      [SETTLEMENT_POLICY_KEY]: {
        settingValue: JSON.stringify({
          versions: [
            { version: 1, mode: "tier", effectiveAt: pastTime, setBy: "u1", reason: "과거 설정" },
            { version: 2, mode: "product_category", effectiveAt: futureTime, setBy: "u2", reason: "미래 설정" },
          ],
        }),
      },
    };

    const currentState = await getSettlementPolicyState();
    expect(currentState.state).toBe("tier");
    if (currentState.state !== "not_started") {
      expect(currentState.version).toBe(1);
    }

    // at = 과거 시점 이전이면 not_started
    const olderState = await getSettlementPolicyState(new Date(Date.now() - 7200000).toISOString());
    expect(olderState.state).toBe("not_started");
  });

  it("3. 동시 append 2건이 version 1, 2로 중복/유실 없이 기록됨", async () => {
    const p1 = appendSettlementPolicyVersion({
      mode: "tier",
      actor: { uid: "dev1" },
      reason: "첫번째 정책 적용",
    });
    const p2 = appendSettlementPolicyVersion({
      mode: "tier",
      actor: { uid: "dev2" },
      reason: "두번째 정책 적용",
    });

    const [res1, res2] = await Promise.all([p1, p2]);
    expect([res1.version, res2.version].sort()).toEqual([1, 2]);

    const history = await getSettlementPolicyHistory();
    expect(history).toHaveLength(2);
    expect(history[0].version).toBe(2);
    expect(history[1].version).toBe(1);
  });

  it("4. 감사 기록(auditLogs) 쓰기 실패 시 정책 버전도 저장되지 않음", async () => {
    auditFailNext = true;
    await expect(
      appendSettlementPolicyVersion({
        mode: "tier",
        actor: { uid: "dev1" },
        reason: "감사 실패 테스트",
      })
    ).rejects.toThrow("Audit log database failure");

    const state = await getSettlementPolicyState();
    expect(state).toEqual({ state: "not_started" });
  });

  it("5. 잠금 해제 후(PRODUCT_CATEGORY_START_ENABLED = true) product_category 시작 성공 및 version 1 기록", async () => {
    expect(PRODUCT_CATEGORY_START_ENABLED).toBe(true);

    const res = await appendSettlementPolicyVersion({
      mode: "product_category",
      actor: { uid: "dev1" },
      reason: "제품군 단가 전환 시작",
    });

    expect(res.version).toBe(1);
    expect(res.mode).toBe("product_category");

    const state = await getSettlementPolicyState();
    expect(state.state).toBe("product_category");
    if (state.state !== "not_started") {
      expect(state.version).toBe(1);
    }
  });
});
